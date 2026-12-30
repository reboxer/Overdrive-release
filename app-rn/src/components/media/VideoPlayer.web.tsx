// Browser: the recording player (shared/video-player.js): a window over the page with the clip, one camera or all of
// them, what happened when, speed, sound and full screen, by touch or keyboard.
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { CAMERA_ZOOM } from '@components/motion/motion';
import { useNavigation } from '@react-navigation/native';
import { useLatest } from '@hooks/useLatest';
import {
  recordingsApi,
  type Clip,
  type Sidecar,
} from '@api/endpoints/recordings';
import { recordingApi } from '@api/endpoints/recordingSettings';
import VolumeSlider from '@components/media/VolumeSlider';
import { tr } from '@i18n/useT';
import { keyOf, clockAt } from '@lib/clip';
import { downloadMedia, mediaUrl } from '@platform/media';
import { remember, remembered } from '@platform/storage';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { Portal } from 'react-native-paper';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import { lensSpec, Straightener } from './lensDewarp';
import ScrubBar, { type Mark } from './ScrubBar';
import { numberFormat } from '@i18n/formats';
import {
  ArrowDownToLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  KeyboardIcon,
  MaximizeIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from '@components/icons/lucide';
import PrivateCover from '@components/privacy/PrivateCover';

const CAMERAS = ['all', 'front', 'right', 'rear', 'left'] as const;
type Camera = (typeof CAMERAS)[number];
const SPEEDS = [0.1, 0.5, 1, 1.5, 2, 2.5, 3];
const rateText = (n: number) =>
  `${numberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(n)}×`;
/** Dragged down this far, or let go this fast (px, px/ms), it closes. */
const DISMISS = { far: 120, fast: 0.6 };
const HIDE_AFTER = 3000;
const WATCHED_AFTER = 2500;
const WATCHED_RETRY = [1000, 2000, 4000];

/** Where each camera is in the recorded picture, in parts of it: x, y, width, height. */
const TILE: Record<'standard' | 'dashcam', Record<Camera, number[]>> = {
  standard: {
    all: [0, 0, 1, 1],
    front: [0, 0, 0.5, 0.5],
    right: [0.5, 0, 0.5, 0.5],
    rear: [0, 0.5, 0.5, 0.5],
    left: [0.5, 0.5, 0.5, 0.5],
  },
  dashcam: {
    all: [0, 0, 1, 1],
    front: [0, 0, 1, 0.7],
    left: [0, 0.7, 1 / 3, 0.3],
    rear: [1 / 3, 0.7, 1 / 3, 0.3],
    right: [2 / 3, 0.7, 1 / 3, 0.3],
  },
};

const ICON = {
  prev: ChevronLeftIcon,
  next: ChevronRightIcon,
  close: XIcon,
  play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
  pause:
    '<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
  sound: Volume2Icon,
  silent: VolumeXIcon,
  full: MaximizeIcon,
  picture:
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 9V8h2M17 9V8h-2M7 15v1h2M17 15v1h-2"/>',
  download: ArrowDownToLineIcon,
  keys: KeyboardIcon,
};
const KEYS = [
  ['Space, K', 'play_pause'],
  ['← →', 'seek_5'],
  ['J L', 'seek_10'],
  ['[ ]', 'speed'],
  ['↑ ↓', 'volume'],
  ['Shift P N', 'prev_next'],
  ['0 – 4', 'cameras'],
  ['F', 'fullscreen'],
  ['Esc', 'close'],
];

interface PlayerProps {
  clip: Clip;
  title: string;
  /** "Dec 7, 2026 · 14:05 · 42 MB". */
  details: string;
  /** More settings, under the buttons. */
  settings?: React.ReactNode;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** It played to its end. */
  onEnd: () => void;
  /** It was watched long enough to count as seen. */
  onWatched: (clip: Clip) => void;
}

export default function VideoPlayer({
  clip,
  title,
  details,
  settings,
  onPrevious,
  onNext,
  onClose,
  onEnd,
  onWatched,
}: PlayerProps) {
  const t = usePageColors();
  const win = useWindowDimensions();
  const navigation = useNavigation();
  const phone = win.width < 600;
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const windowRef = useRef<View>(null);
  const stage = useRef<View>(null);
  const [source, setSource] = useState<string>();
  const [sidecar, setSidecar] = useState<Sidecar | null>(null);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [straight, setStraight] = useState(false);
  const [ratio, setRatio] = useState(4 / 3);
  const [camera, setCamera] = useState<Camera>(() => {
    const saved = remembered('byd.events.quadrant') as Camera | null;
    return saved && CAMERAS.includes(saved) ? saved : 'all';
  });
  const [muted, setMuted] = useState(
    () => remembered('byd.events.unmuted') !== '1',
  );
  const [volume, setVolume] = useState(() => {
    const v = Number(remembered('byd.events.volume') ?? 1);
    return v >= 0 && v <= 1 ? v : 1;
  });
  const [speed, setSpeed] = useState(1);
  const [panel, setPanel] = useState<'speed' | 'keys' | null>(null);
  const [bar, setBar] = useState(true);
  const [touched, setTouched] = useState(0);
  const key = keyOf(clip);

  useEffect(() => {
    let live = true;
    setSidecar(null);
    setTime(0);
    setLength(0);
    setFailed(false);
    mediaUrl(clip.videoUrl).then(url => live && setSource(url));
    const abort = new AbortController();
    recordingsApi
      .sidecar(clip, abort.signal)
      .then(s => live && setSidecar(s))
      .catch(() => undefined);
    return () => {
      live = false;
      abort.abort();
    };
    // Its watched mark changing is not another clip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Sound starts off unless clips are recorded with it, or this browser chose.
  useEffect(() => {
    if (remembered('byd.events.unmuted') !== null) return;
    recordingApi
      .audio()
      .then(a => a?.enabled && setMuted(false))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = muted;
    v.volume = volume;
    v.playbackRate = speed;
  }, [muted, volume, speed, source]);

  // A clip recorded without lens correction is straightened while it plays.
  useEffect(() => {
    const v = video.current;
    const c = canvas.current;
    if (!sidecar?.lens?.raw || !v || !c) return;
    let straightener: Straightener | undefined;
    let live = true;
    recordingsApi
      .lensStrength()
      .then(strength => {
        const spec = lensSpec(sidecar, strength);
        if (!live || !spec) return;
        straightener = new Straightener(v, c, () => setStraight(false));
        straightener.show(spec);
        setStraight(true);
      })
      // The clip plays as it was recorded.
      .catch(() => undefined);
    return () => {
      live = false;
      straightener?.close();
      setStraight(false);
    };
  }, [sidecar]);

  // Seen once it has played for a moment without a stop.
  const seen = useLatest(onWatched);
  const watched = clip.watched === true;
  useEffect(() => {
    if (!playing || watched || !clip.id) return;
    const timer = setTimeout(() => {
      const tell = (attempt: number) =>
        recordingsApi
          .watched(clip)
          .then(r => {
            if (!r.success) throw new Error();
            seen.current(clip);
          })
          .catch(() => {
            if (attempt < WATCHED_RETRY.length)
              setTimeout(() => tell(attempt + 1), WATCHED_RETRY[attempt]);
          });
      tell(0);
    }, WATCHED_AFTER);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, watched, key]);

  useEffect(() => {
    if (!bar || !playing) return;
    const timer = setTimeout(() => setBar(false), HIDE_AFTER);
    return () => clearTimeout(timer);
  }, [bar, playing, touched]);
  const touch = () => {
    setBar(true);
    setTouched(n => n + 1);
  };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => undefined);
    else v.pause();
  };
  const seek = (ms: number) => {
    const v = video.current;
    if (!v || !length) return;
    v.currentTime = clamp(ms, 0, length) / 1000;
    setTime(v.currentTime * 1000);
  };
  const pick = (next: Camera) => {
    const to = next === camera ? 'all' : next;
    remember('byd.events.quadrant', to);
    setCamera(to);
    touch();
  };
  const mute = (off: boolean) => {
    remember('byd.events.unmuted', off ? '0' : '1');
    setMuted(off);
  };
  const louder = (to: number) => {
    const v = Math.round(clamp(to, 0, 1) * 100) / 100;
    remember('byd.events.volume', String(v));
    setVolume(v);
    mute(v === 0);
  };
  const faster = (by: number) => {
    const at = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, at + by))]);
  };
  const fill = (what: React.RefObject<View | null>) => {
    if (document.fullscreenElement) document.exitFullscreen();
    else {
      const el = what.current as unknown as HTMLElement | null;
      // An iPhone gives full screen to a video only.
      const ios = video.current as unknown as {
        webkitEnterFullscreen?: () => void;
      };
      if (el?.requestFullscreen) el.requestFullscreen().catch(() => undefined);
      else ios?.webkitEnterFullscreen?.();
    }
  };

  const press = (e: KeyboardEvent): boolean => {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const target = e.target as HTMLElement | null;
    if (target?.matches?.('input, textarea, select')) return false;
    // A focused button keeps its own Space and Enter.
    const onButton = !!target?.closest?.('[role="button"], button');
    switch (e.key) {
      case ' ':
        if (onButton) return false;
        toggle();
        return true;
      case 'k':
      case 'K':
        toggle();
        return true;
      case 'ArrowLeft':
        seek(time - 5000);
        return true;
      case 'ArrowRight':
        seek(time + 5000);
        return true;
      case 'j':
      case 'J':
        seek(time - 10000);
        return true;
      case 'l':
      case 'L':
        seek(time + 10000);
        return true;
      case '[':
        faster(-1);
        return true;
      case ']':
        faster(1);
        return true;
      case 'ArrowUp':
        louder(volume + 0.1);
        return true;
      case 'ArrowDown':
        louder(volume - 0.1);
        return true;
      case 'P':
        if (e.shiftKey) onPrevious?.();
        return e.shiftKey;
      case 'N':
        if (e.shiftKey) onNext?.();
        return e.shiftKey;
      case 'f':
      case 'F':
        fill(windowRef);
        return true;
      case 'Escape':
        if (panel) setPanel(null);
        else onClose();
        return true;
      default:
        if (!/^[0-4]$/.test(e.key)) return false;
        pick(CAMERAS[Number(e.key)]);
        return true;
    }
  };
  // Its header dragged down closes it.
  const drag = useRef<{ x: number; y: number; last: number; at: number }>(null);
  const [pulled, setPulled] = useState<number | null>(null);
  const grab = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[role="button"], button')) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      last: e.clientY,
      at: e.timeStamp,
    };
  };
  const pull = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    const dx = Math.abs(e.clientX - d.x);
    if (pulled === null) {
      if (Math.abs(dy) < 10 && dx < 10) return;
      if (dx > Math.abs(dy) * 1.4) {
        drag.current = null;
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setPulled(dy < 0 ? -Math.sqrt(-dy * 4) : dy);
    d.last = e.clientY;
    d.at = e.timeStamp;
  };
  const letGo = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || pulled === null) return;
    const speedNow = (e.clientY - d.last) / Math.max(1, e.timeStamp - d.at);
    if (e.clientY - d.y > DISMISS.far || speedNow > DISMISS.fast) {
      if (document.fullscreenElement) document.exitFullscreen();
      setPulled(win.height);
      setTimeout(onClose, 280);
    } else setPulled(null);
  };

  const latest = useLatest(press);
  const close = useLatest(onClose);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (latest.current(e)) e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [latest]);
  useEffect(
    () => navigation.addListener('blur', () => close.current()),
    [close, navigation],
  );

  const layout = sidecar?.layout === 'dashcam' ? 'dashcam' : 'standard';
  const [x, y, w, h] = TILE[layout][camera];
  const scale = Math.min(1 / w, 1 / h);
  // The chosen camera's middle goes to the middle of the picture.
  const zoom: ViewStyle = {
    transform: [
      { translateX: `${(0.5 - (x + w / 2) * scale) * 100}%` },
      { translateY: `${(0.5 - (y + h / 2) * scale) * 100}%` },
      { scale },
    ],
  };
  const kinds = new Set(sidecar?.events?.map(e => e.type.toLowerCase()));
  const legend = LEGEND.filter(l => kinds.has(l.kind)).map(l => ({
    label: tr(l.label),
    color: KIND_COLOR[l.kind],
    short: false,
  }));
  const marks: Mark[] = [];
  for (const type of ['cloud', 'screen'] as const) {
    const fired = (sidecar?.deterrents ?? []).filter(
      d => d.type === type && d.tMs >= 0 && d.tMs <= length,
    );
    if (!fired.length) continue;
    const color = DETERRENT_COLOR[type];
    marks.push(...fired.map(d => ({ at: d.tMs, color })));
    legend.push({
      label: tr(`events.legend_deterrent_${type}`),
      color,
      short: false,
    });
  }
  const before = sidecar?.preRecordMs ?? -1;
  const asked = sidecar?.requestedPreRecordMs ?? 0;
  if (before >= 0 && asked > 0 && before <= length) {
    const seconds = (ms: number) => `${Math.round(ms / 1000)} s`;
    // Close enough to what was asked for counts as all of it.
    const short = before + 2000 < asked;
    marks.push({ at: before, color: t.onSurface });
    legend.unshift({
      label: tr(
        short ? 'events.legend_trigger_short' : 'events.legend_trigger',
        {
          pre: seconds(before),
          requested: seconds(asked),
        },
      ),
      color: t.onSurface,
      short,
    });
  }

  const button = (
    icon: LineArt,
    label: string,
    onPress: (() => void) | undefined,
    on = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress, selected: on }}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.button,
        on && { backgroundColor: t.secondaryContainer },
        !onPress && styles.off,
      ]}
    >
      <LineIcon
        icon={icon}
        size={20}
        color={on ? t.onSecondaryContainer : t.onSurface}
      />
    </Pressable>
  );
  const text = { color: t.onSurface };
  const soft = { color: t.onSurfaceVariant };
  return (
    <Portal>
      <View
        style={[
          styles.back,
          !!pulled && {
            backgroundColor: `rgba(0, 0, 0, ${
              0.72 * (1 - Math.min(0.8, Math.max(0, pulled) / 400))
            })`,
          },
        ]}
      >
        <Pressable
          accessible={false}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          ref={windowRef}
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={[
            styles.window,
            { backgroundColor: t.tile, maxHeight: win.height },
            phone && styles.windowPhone,
            pulled !== null && { transform: [{ translateY: pulled }] },
            (pulled === null || pulled === win.height) && styles.settle,
          ]}
        >
          <View
            onPointerDown={grab as never}
            onPointerMove={pull as never}
            onPointerUp={letGo as never}
            onPointerCancel={letGo as never}
            style={styles.head}
          >
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.title, text]}
            >
              {title}
            </Text>
            {button(ICON.prev, tr('events.prev'), onPrevious)}
            {button(ICON.next, tr('events.next'), onNext)}
            {button(ICON.close, tr('common.close'), onClose)}
          </View>
          <View
            ref={stage}
            onPointerMove={touch}
            style={[
              styles.stage,
              {
                aspectRatio: ratio,
                maxHeight: win.height - (phone ? 260 : 220),
              },
            ]}
          >
            <Animated.View style={[styles.picture, zoom, CAMERA_ZOOM]}>
              <video
                ref={video}
                src={source}
                autoPlay
                playsInline
                onClick={() => {
                  touch();
                  toggle();
                }}
                onLoadedMetadata={e => {
                  const v = e.currentTarget;
                  setLength(
                    Number.isFinite(v.duration) ? v.duration * 1000 : 0,
                  );
                  if (v.videoWidth) setRatio(v.videoWidth / v.videoHeight);
                  v.playbackRate = speed;
                }}
                onTimeUpdate={e => setTime(e.currentTarget.currentTime * 1000)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  setPlaying(false);
                  onEnd();
                }}
                onError={() => source && setFailed(true)}
                style={VIDEO}
              />
              <canvas
                ref={canvas}
                aria-hidden
                style={{
                  ...VIDEO,
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  display: straight ? 'block' : 'none',
                }}
              />
              <PrivateCover />
            </Animated.View>
            {failed && (
              <View style={styles.failed}>
                <Text style={styles.white}>
                  {tr('events.empty_failed_title')}
                </Text>
              </View>
            )}
            <View
              accessibilityLabel={tr('events.quadrant_group')}
              pointerEvents={bar ? 'auto' : 'none'}
              style={[styles.cameras, !bar && styles.gone]}
            >
              {CAMERAS.map(c => {
                const [cx, cy, cw, ch] = TILE[layout][c];
                return (
                  <Pressable
                    key={c}
                    accessibilityRole="button"
                    accessibilityLabel={tr(`events.quadrant_${c}`)}
                    accessibilityState={{ selected: c === camera }}
                    onPress={() => pick(c)}
                    style={[styles.camera, c === camera && styles.cameraOn]}
                  >
                    <LineIcon
                      size={20}
                      color="#FFFFFF"
                      icon={`<rect x="3" y="3" width="18" height="18" rx="1.5" stroke-width="1.2" opacity="0.6"/><rect x="${
                        3 + cx * 18
                      }" y="${3 + cy * 18}" width="${cw * 18}" height="${
                        ch * 18
                      }" fill="currentColor" stroke="none"/>`}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={styles.scrub}>
            <ScrubBar
              position={time}
              duration={length}
              sidecar={sidecar}
              colors={KIND_COLOR}
              marks={marks}
              color={t.primary}
              height={36}
              label={tr('events.seek_aria')}
              onSeek={seek}
            />
          </View>
          {legend.length > 0 && (
            <View style={styles.legend}>
              {legend.map(l => (
                <View key={l.label} style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: l.color }]} />
                  <Text
                    style={[
                      styles.caption,
                      soft,
                      l.short && { color: t.warning },
                    ]}
                  >
                    {l.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <View style={styles.controls}>
            {button(
              playing ? ICON.pause : ICON.play,
              tr('events.player_play_pause'),
              toggle,
            )}
            <Text style={[styles.time, text]}>
              {`${clockAt(time)} / ${clockAt(length)}`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('events.player_speed')}
              accessibilityState={{ expanded: panel === 'speed' }}
              onPress={() => setPanel(panel === 'speed' ? null : 'speed')}
              style={[
                styles.speed,
                {
                  backgroundColor: speed === 1 ? t.well : t.secondaryContainer,
                },
              ]}
            >
              <Text style={[styles.caption, styles.bold, text]}>
                {rateText(speed)}
              </Text>
            </Pressable>
            {button(
              muted ? ICON.silent : ICON.sound,
              tr('events.player_mute'),
              () => mute(!muted),
            )}
            {!phone && (
              <VolumeSlider
                value={muted ? 0 : volume}
                width={80}
                color={t.primary}
                rail={t.wellStrong}
                label={tr('events.player_volume')}
                onChange={louder}
              />
            )}
            <View style={styles.push} />
            {!phone &&
              button(
                ICON.keys,
                tr('events.shortcuts_title'),
                () => setPanel(panel === 'keys' ? null : 'keys'),
                panel === 'keys',
              )}
            {button(
              ICON.picture,
              tr('events.player_fullscreen_video_only'),
              () => fill(stage),
            )}
            {button(ICON.full, tr('events.player_fullscreen'), () =>
              fill(windowRef),
            )}
          </View>
          {panel === 'speed' && (
            <View style={styles.panel}>
              {SPEEDS.map(s => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  accessibilityState={{ selected: s === speed }}
                  onPress={() => {
                    setSpeed(s);
                    setPanel(null);
                  }}
                  style={[
                    styles.speed,
                    {
                      backgroundColor:
                        s === speed ? t.secondaryContainer : t.well,
                    },
                  ]}
                >
                  <Text style={[styles.caption, styles.bold, text]}>
                    {rateText(s)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          {panel === 'keys' && (
            <View style={styles.keys}>
              {KEYS.map(([keys, name]) => (
                <View key={name} style={styles.key}>
                  <Text
                    style={[styles.caption, styles.bold, styles.keyName, text]}
                  >
                    {keys}
                  </Text>
                  <Text style={[styles.caption, soft]}>
                    {tr(`events.shortcut_${name}`)}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {settings && <View style={styles.settings}>{settings}</View>}
          <View style={styles.foot}>
            <Text numberOfLines={1} style={[styles.details, soft]}>
              {details}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => downloadMedia(clip.videoUrl, clip.filename)}
              style={[styles.download, { backgroundColor: t.wellStrong }]}
            >
              <LineIcon icon={ICON.download} size={18} color={t.onSurface} />
              <Text style={[styles.caption, styles.bold, text]}>
                {tr('common.download')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Portal>
  );
}

const LEGEND = [
  { kind: 'motion', label: 'events.legend_motion' },
  { kind: 'person', label: 'events.actor_person' },
  { kind: 'car', label: 'events.actor_vehicle' },
  { kind: 'bike', label: 'events.actor_bike' },
  { kind: 'animal', label: 'events.actor_animal' },
];
const KIND_COLOR: Record<string, string> = {
  motion: 'rgba(148, 163, 184, 0.6)',
  person: 'rgba(239, 68, 68, 0.85)',
  car: 'rgba(59, 130, 246, 0.85)',
  bike: 'rgba(251, 146, 60, 0.85)',
  animal: 'rgba(168, 85, 247, 0.85)',
};
const DETERRENT_COLOR = { cloud: '#14B8A6', screen: '#EAB308' };
const VIDEO: React.CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  display: 'block',
};

const styles = StyleSheet.create({
  picture: { ...StyleSheet.absoluteFill, transformOrigin: 'top left' },
  back: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  window: {
    width: '94%',
    maxWidth: 980,
    borderRadius: 20,
    overflow: 'hidden',
  },
  settle: {
    transitionProperty: 'transform',
    transitionDuration: '280ms',
  } as never,
  windowPhone: { width: '100%', height: '100%', borderRadius: 0 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 20,
    paddingEnd: 8,
    paddingVertical: 6,
    touchAction: 'none',
    userSelect: 'none',
  } as never,
  title: { flex: 1, fontSize: 16, fontWeight: '600' },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.35 },
  stage: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#000000',
    justifyContent: 'center',
  },
  failed: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  white: { color: '#FFFFFF', fontSize: 14 },
  cameras: {
    position: 'absolute',
    top: 12,
    end: 12,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  gone: { opacity: 0 },
  camera: {
    width: 44,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.6,
  },
  cameraOn: { opacity: 1, backgroundColor: 'rgba(255, 255, 255, 0.25)' },
  scrub: { flexDirection: 'row', paddingHorizontal: 8, marginTop: 4 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    rowGap: 4,
    paddingHorizontal: 20,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  time: { fontSize: 13, fontVariant: ['tabular-nums'], marginEnd: 6 },
  caption: { fontSize: 13 },
  bold: { fontWeight: '600' },
  speed: {
    minWidth: 48,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  push: { flex: 1 },
  panel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  keys: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  key: { flexDirection: 'row', width: '50%', gap: 10, paddingVertical: 3 },
  keyName: { width: 80 },
  settings: { paddingHorizontal: 12 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingStart: 20,
    paddingEnd: 12,
    paddingTop: 4,
    paddingBottom: 12,
  },
  details: { flex: 1, fontSize: 13 },
  download: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 18,
  },
});
