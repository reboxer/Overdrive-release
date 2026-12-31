// Browser: the recording player (shared/video-player.js): a window over the page with the clip, one camera or all of
// them, what happened when, speed, sound and full screen, by touch or keyboard. An event also has its windshield video.
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  versionOf,
  type Clip,
  type Sidecar,
} from '@api/endpoints/recordings';
import { recordingApi } from '@api/endpoints/recordingSettings';
import { wait } from '@api/within';
import WButton from '@components/buttons/WButton';
import VolumeSlider from '@components/media/VolumeSlider';
import { tr } from '@i18n/useT';
import { keyOf, clockAt, otherCamera } from '@lib/clip';
import { downloadMedia, mediaUrl } from '@platform/media';
import { remember, remembered } from '@platform/storage';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { Portal } from 'react-native-paper';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import { lensSpec, Straightener } from './lensDewarp';
import ScrubBar from './ScrubBar';
import PrivateCover from '@components/privacy/PrivateCover';
import { ClipPlayback, type ClipStatus } from './web/clipPlayback';
import { markedRanges, nextMoment } from './web/markedMoments';
import {
  CAMERAS,
  KIND_COLOR,
  legendOf,
  TILE,
  TILE_ICON,
  type Camera,
} from './web/playerLook';
import {
  KeysPanel,
  RateChip,
  rateStep,
  SpeedPanel,
  StatusBox,
} from './web/PlayerPanels';
import { usePullDown } from './web/usePullDown';
import { useScrubFrame } from './web/useScrubFrame';
import {
  PauseFilledIcon,
  PictureInPictureIcon,
  PlayFilledIcon,
} from '@components/icons/lineIcons';
import {
  ArrowDownToLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  KeyboardIcon,
  MaximizeIcon,
  ScissorsIcon,
  SwitchCameraIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from '@components/icons/lucide';

const HIDE_AFTER = 3000;
const HINT_FOR = 2000;
const WATCHED_AFTER = 2500;
const WATCHED_RETRY = [1000, 2000, 4000];
/** Marked moments are waited for this long before the clip just plays. */
const MOMENTS_WITHIN = 2000;
const SOUND_WITHIN = 750;
/** What an excerpt can be cut from. */
const CUTS = ['sentry', 'proximity', 'normal'];

interface PlayerProps {
  clip: Clip;
  title: string;
  /** "Dec 7, 2026 · 14:05 · 42 MB", of the video on screen. */
  detailsOf: (file: Clip) => string;
  /** More settings, under the buttons. */
  settings?: React.ReactNode;
  /** Of a Sentry clip, only the moments something happened. */
  markedOnly?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** It played to its end; `saved`: its watched mark is written. */
  onEnd?: (saved: Promise<unknown>) => void;
  /** It was watched long enough to count as seen. */
  onWatched: (clip: Clip) => void;
  /** Asks what part of the video to save, both in ms. False: nothing, and it plays on. */
  onExcerpt?: (file: Clip, at: number, length: number) => Promise<boolean>;
  /** Deletes only the video of an event on screen. */
  onDeleteOne?: (front: boolean) => Promise<void>;
}

/** What is known of the marked moments while a clip plays. */
interface Moments {
  sidecar: Sidecar | null;
  ranges: ReturnType<typeof markedRanges> | null;
  /** It came too late, or not at all. */
  skip: boolean;
  finished: boolean;
  shown: boolean;
}

/** Tells the car a clip was watched, a few times if it has to. */
async function tellWatched(clip: Clip): Promise<boolean> {
  for (const pause of [0, ...WATCHED_RETRY]) {
    if (pause) await wait(pause);
    const r = await recordingsApi.watched(clip).catch(() => null);
    if (r?.success) return true;
  }
  return false;
}

export default function VideoPlayer({
  clip,
  title,
  detailsOf,
  settings,
  markedOnly = false,
  onPrevious,
  onNext,
  onClose,
  onEnd,
  onWatched,
  onExcerpt,
  onDeleteOne,
}: PlayerProps) {
  const t = usePageColors();
  const win = useWindowDimensions();
  const navigation = useNavigation();
  const phone = win.width < 600;
  const video = useRef<HTMLVideoElement | null>(null);
  /** The window is put over the page a moment later: there is no element to open a clip in before. */
  const [there, setThere] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const windowRef = useRef<View>(null);
  const stage = useRef<View>(null);
  const showVideo = useCallback((v: HTMLVideoElement | null) => {
    video.current = v;
    setThere(v !== null);
  }, []);
  const playback = useRef<ClipPlayback>(null);
  const [status, setStatus] = useState<ClipStatus>('opening');
  const [poster, setPoster] = useState<string>();
  const [sidecar, setSidecar] = useState<Sidecar | null>(null);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [playing, setPlaying] = useState(false);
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
  /** The windshield video is wanted, of every event that has one. */
  const [front, setFront] = useState(false);
  /** Seconds until the windshield video starts. */
  const [late, setLate] = useState(0);
  const [asking, setAsking] = useState(false);
  const partner = clip.partners?.[0];
  const onFront = front && !!partner;
  const file = onFront ? partner : clip;
  const key = keyOf(file);
  /** Where the next video opens, in ms, and whether it plays. */
  const start = useRef({ at: 0, play: true });
  const moments = useRef<Moments>(null);
  const scrub = useScrubFrame(file);
  const held = useRef<{ resume: boolean }>(null);
  const saved = useRef<Promise<unknown>>(Promise.resolve());

  // Of a Sentry clip only what was marked: on to the next moment, or done after the last one.
  const follow = (starting = false) => {
    const v = video.current;
    const m = moments.current;
    if (!markedOnly || !v || !m?.sidecar || m.skip || m.finished) return;
    if (held.current || v.seeking || v.ended || !(v.duration > 0)) return;
    if (!starting && v.paused) return;
    m.ranges ??= markedRanges(m.sidecar, v.duration);
    if (!m.ranges.length) return;
    const next = nextMoment(m.ranges, v.currentTime);
    if (typeof next === 'number') v.currentTime = next;
    else if (next === 'stay') m.shown = true;
    else if (!starting) {
      m.finished = true;
      v.pause();
      // They can all be shorter than it takes to count as seen.
      if (m.shown) see();
      onEnd?.(saved.current);
    }
  };
  const run = useLatest(follow);
  const wanted = useLatest(markedOnly);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    let live = true;
    const { at, play } = start.current;
    start.current = { at: 0, play: true };
    setSidecar(null);
    setTime(at);
    setLength(0);
    setPoster(undefined);
    moments.current = null;
    held.current = null;
    if (file.thumbnailUrl)
      mediaUrl(file.thumbnailUrl).then(url => {
        const image = new Image();
        image.onload = () => live && setPoster(url);
        image.src = url;
      });
    const now = new ClipPlayback(v, file, at / 1000, {
      status: setStatus,
      silenced: () => setMuted(true),
    });
    playback.current = now;
    now.open();
    const abort = new AbortController();
    const m: Moments | null =
      file.type === 'sentry'
        ? {
            sidecar: null,
            ranges: null,
            skip: false,
            finished: false,
            shown: false,
          }
        : null;
    moments.current = m;
    const known = recordingsApi
      .sidecar(file, abort.signal)
      .then(s => {
        if (!live) return;
        setSidecar(s);
        if (m) m.sidecar = s;
        run.current();
      })
      .catch(() => undefined);
    // Nothing unmarked plays first, unless the moments don't come.
    if (play && m && wanted.current)
      Promise.race([known, wait(MOMENTS_WITHIN)]).then(() => {
        if (!live) return;
        m.skip = !m.sidecar;
        run.current(true);
        now.play();
      });
    else if (play) now.play();
    return () => {
      live = false;
      abort.abort();
      now.close();
      scrub.clear();
    };
    // Its watched mark changing is not another clip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, there]);
  useEffect(() => {
    if (moments.current) moments.current.finished = false;
    run.current();
  }, [markedOnly, run]);

  // Sound starts off unless clips are recorded with it, or this browser chose. A late answer doesn't turn it on.
  useEffect(() => {
    if (remembered('byd.events.unmuted') !== null) return;
    const until = Date.now() + SOUND_WITHIN;
    recordingApi
      .audio()
      .then(a => a?.enabled && Date.now() < until && setMuted(false))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = muted;
    v.volume = volume;
    v.playbackRate = speed;
  }, [muted, volume, speed, key, there]);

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
  const row = keyOf(clip);
  const see = () => {
    if (watched || !clip.id) return;
    saved.current = tellWatched(clip).then(ok => ok && seen.current(clip));
  };
  useEffect(() => {
    if (!playing || watched) return;
    const timer = setTimeout(see, WATCHED_AFTER);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, watched, row]);

  useEffect(() => {
    if (!bar || !playing) return;
    const timer = setTimeout(() => setBar(false), HIDE_AFTER);
    return () => clearTimeout(timer);
  }, [bar, playing, touched]);
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(() => setLate(0), HINT_FOR);
    return () => clearTimeout(timer);
  }, [late]);
  const touch = () => {
    setBar(true);
    setTouched(n => n + 1);
  };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) playback.current?.play();
    else v.pause();
  };
  const seek = (ms: number) => {
    const v = video.current;
    if (!v || !length) return;
    v.currentTime = clamp(ms, 0, length) / 1000;
    setTime(v.currentTime * 1000);
  };
  const hold = (on: boolean) => {
    const v = video.current;
    if (!v) return;
    if (on) {
      held.current = { resume: !v.paused };
      v.pause();
      return;
    }
    const resume = held.current?.resume;
    held.current = null;
    scrub.stop();
    if (resume) playback.current?.play();
  };
  const switchSource = () => {
    const to = otherCamera(!onFront, time, partner?.offsetMs ?? 0);
    start.current = { at: to.at, play: playing };
    setLate(to.late);
    setFront(!onFront);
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
  /** A dialog over the player has the keys. */
  const ask = async (dialog: () => Promise<unknown>) => {
    setAsking(true);
    await dialog().finally(() => setAsking(false));
  };
  const excerpt = () =>
    ask(async () => {
      video.current?.pause();
      if (!(await onExcerpt!(file, time, length)) && playing)
        playback.current?.play();
    });

  const press = (e: KeyboardEvent): boolean => {
    if (asking) return false;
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
        setSpeed(rateStep(speed, -1));
        return true;
      case ']':
        setSpeed(rateStep(speed, 1));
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
  const { pulled, handlers } = usePullDown(win.height, onClose);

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

  /** One camera saved alone, or the windshield: always whole. */
  const single = onFront || sidecar?.layout === 'camera';
  const layout = sidecar?.layout === 'dashcam' ? 'dashcam' : 'standard';
  const [x, y, w, h] = TILE[layout][single ? 'all' : camera];
  const scale = Math.min(1 / w, 1 / h);
  // The chosen camera's middle goes to the middle of the picture.
  const zoom: ViewStyle = {
    transform: [
      { translateX: `${(0.5 - (x + w / 2) * scale) * 100}%` },
      { translateY: `${(0.5 - (y + h / 2) * scale) * 100}%` },
      { scale },
    ],
  };
  const { legend, marks } = legendOf(sidecar, length, t.onSurface);
  const cuts =
    !!onExcerpt &&
    !!versionOf(file) &&
    length >= 1000 &&
    CUTS.includes(file.type);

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
          <View {...handlers} style={styles.head}>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.title, text]}
            >
              {title}
            </Text>
            {button(ChevronLeftIcon, tr('events.prev'), onPrevious)}
            {button(ChevronRightIcon, tr('events.next'), onNext)}
            {button(XIcon, tr('common.close'), onClose)}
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
                ref={showVideo}
                poster={status === 'opening' ? poster : undefined}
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
                onTimeUpdate={e => {
                  if (held.current) return;
                  setTime(e.currentTarget.currentTime * 1000);
                  follow();
                }}
                onSeeking={() => {
                  if (moments.current) moments.current.finished = false;
                }}
                onSeeked={() => !held.current && scrub.clear()}
                onPlay={e => {
                  setPlaying(true);
                  const m = moments.current;
                  if (!m?.finished || !m.ranges) return;
                  m.finished = false;
                  e.currentTarget.currentTime = m.ranges[0][0];
                }}
                onPause={() => !held.current && setPlaying(false)}
                onEnded={() => {
                  setPlaying(false);
                  onEnd?.(saved.current);
                }}
                style={VIDEO}
              />
              <canvas
                ref={canvas}
                aria-hidden
                style={{ ...OVER, display: straight ? 'block' : 'none' }}
              />
              {scrub.frame && <img src={scrub.frame} alt="" style={OVER} />}
              <PrivateCover />
            </Animated.View>
            {status && (
              <StatusBox
                status={status}
                preview={!!poster}
                onRetry={() => playback.current?.retry()}
              />
            )}
            {partner && (
              <View
                pointerEvents={bar ? 'box-none' : 'none'}
                style={[styles.source, !bar && styles.gone]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr('tlview.sourceSwitch')}
                  onPress={() => {
                    touch();
                    switchSource();
                  }}
                  style={styles.sourceButton}
                >
                  <LineIcon icon={SwitchCameraIcon} size={18} color="#FFFFFF" />
                  <Text style={styles.white}>
                    {tr(onFront ? 'tlview.sourceOem' : 'tlview.sourceMosaic')}
                  </Text>
                </Pressable>
              </View>
            )}
            {late > 0 && (
              <View pointerEvents="none" style={styles.late}>
                <Text accessibilityLiveRegion="polite" style={styles.white}>
                  {tr('events.front_starts_later', { seconds: late })}
                </Text>
              </View>
            )}
            {!single && (
              <View
                accessibilityLabel={tr('events.quadrant_group')}
                pointerEvents={bar ? 'auto' : 'none'}
                style={[styles.cameras, !bar && styles.gone]}
              >
                {CAMERAS.map(c => {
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
                        icon={TILE_ICON[layout][c]}
                        size={20}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}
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
              onHold={hold}
              onMove={ms => {
                setTime(ms);
                scrub.show(ms);
              }}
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
              playing ? PauseFilledIcon : PlayFilledIcon,
              tr('events.player_play_pause'),
              toggle,
            )}
            <Text style={[styles.time, text]}>
              {`${clockAt(time)} / ${clockAt(length)}`}
            </Text>
            <RateChip
              rate={speed}
              label={tr('events.player_speed')}
              on={speed !== 1}
              expanded={panel === 'speed'}
              onPress={() => setPanel(panel === 'speed' ? null : 'speed')}
            />
            {button(
              muted ? VolumeXIcon : Volume2Icon,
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
                KeyboardIcon,
                tr('events.shortcuts_title'),
                () => setPanel(panel === 'keys' ? null : 'keys'),
                panel === 'keys',
              )}
            {button(
              PictureInPictureIcon,
              tr('events.player_fullscreen_video_only'),
              () => fill(stage),
            )}
            {button(MaximizeIcon, tr('events.player_fullscreen'), () =>
              fill(windowRef),
            )}
          </View>
          {panel === 'speed' && (
            <SpeedPanel value={speed} onChange={setSpeed} />
          )}
          {panel === 'keys' && <KeysPanel />}
          {settings && <View style={styles.settings}>{settings}</View>}
          <View style={styles.foot}>
            <Text numberOfLines={1} style={[styles.details, soft]}>
              {detailsOf(file)}
            </Text>
            {partner && onDeleteOne && (
              <WButton
                danger
                label={tr('events.delete_this_video_only')}
                onPress={() => ask(() => onDeleteOne(onFront))}
              />
            )}
            {cuts && (
              <WButton
                secondary
                icon={ScissorsIcon}
                label={tr('events.clip_excerpt')}
                onPress={excerpt}
              />
            )}
            <WButton
              quiet
              icon={ArrowDownToLineIcon}
              label={tr('common.download')}
              onPress={() => downloadMedia(file.videoUrl, file.filename)}
            />
          </View>
        </View>
      </View>
    </Portal>
  );
}

const VIDEO: React.CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  display: 'block',
};

const OVER: React.CSSProperties = {
  ...VIDEO,
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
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
  white: { color: '#FFFFFF', fontSize: 14 },
  source: { position: 'absolute', top: 12, start: 12 },
  sourceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  late: {
    position: 'absolute',
    top: 72,
    start: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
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
  push: { flex: 1 },
  settings: { paddingHorizontal: 12 },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingStart: 20,
    paddingEnd: 12,
    paddingTop: 4,
    paddingBottom: 12,
  },
  details: { flexGrow: 1, fontSize: 13 },
});
