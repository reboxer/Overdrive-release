// Car: recording playback (VideoPlayerFragment). The picture is the classic player's own view, which can zoom to
// one camera; every control is drawn here over it.
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  UIManager,
  View,
  findNodeHandle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { useIsFocused } from '@react-navigation/native';
import { useFade } from '@hooks/useFade';
import { PLACED } from '@theme/sides';
import {
  recordingsApi,
  type Clip,
  type Sidecar,
} from '@api/endpoints/recordings';
import { recordingApi } from '@api/endpoints/recordingSettings';
import { BASE_URL } from '@api/transport';
import { tr } from '@i18n/useT';
import { clipSize } from '@i18n/bytes';
import { clockAt, keyOf } from '@lib/clip';
import { openWith } from '@platform/recordingsNative';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import NativeVideo, { type Progress } from './NativeVideo';
import ScrubBar from './ScrubBar';
import PrivateCover from '@components/privacy/PrivateCover';

const QUADRANTS = ['ALL', 'FRONT', 'RIGHT', 'REAR', 'LEFT'] as const;
type Quadrant = (typeof QUADRANTS)[number];
const LEGEND = ['person', 'car', 'bike', 'animal', 'motion'];
export const MUTED = 'video_player.muted';
const QUADRANT = 'video_player.quadrant';
const HIDE_AFTER = 3000;
const FADE = 250;
const LATE_MS = 2000;

const INK = '#FFFFFF';
const INK_SOFT = 'rgba(255, 255, 255, 0.7)';
const GLASS = 'rgba(10, 20, 16, 0.65)';
const STROKE = 'rgba(255, 255, 255, 0.14)';
const SCRIM = 'rgba(0, 0, 0, 0.55)';

/** Hands a clip that won't play here to another app. */
async function openElsewhere(path: string) {
  try {
    await openWith(path, tr('player.play_with_chooser'));
  } catch (e) {
    showToast(
      tr('player.toast_cannot_play_video', { error: (e as Error).message }),
      'error',
    );
  }
}

export default function VideoPlayer({
  clip: whole,
  title,
  full,
  onFull,
  onPrevious,
  onNext,
  onDuration,
  external = false,
  playhead,
  front,
  showName = false,
  style,
}: {
  clip: Clip;
  title: string;
  full: boolean;
  onFull: (full: boolean) => void;
  /** Missing when there is none. */
  onPrevious?: () => void;
  onNext?: () => void;
  onDuration?: (ms: number) => void;
  /** Another recorder's file on this device: one picture, and nothing known about it. */
  external?: boolean;
  /** Kept at the position in ms while it plays, else null. */
  playhead?: React.RefObject<number | null>;
  /** The windshield video of the same moment. */
  front?: Clip;
  /** Full screen, the file is named. */
  showName?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const view = useRef(null);
  const [progress, setProgress] = useState<Progress>(STILL);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [sidecar, setSidecar] = useState<Sidecar | null>(null);
  const [quadrant, setQuadrant] = useState<Quadrant>(
    () => (remembered(QUADRANT) as Quadrant | null) ?? 'ALL',
  );
  const [muted, setMuted] = useState(() => remembered(MUTED) !== 'false');
  const active = useIsFocused();
  const [shown, setShown] = useState(true);
  const [held, setHeld] = useState(false);
  const fade = useFade(shown, FADE);
  /** Counts touches, so each one starts the hiding time again. */
  const [touched, setTouched] = useState(0);
  /** Stays chosen for the clips before and after. */
  const [wantFront, setWantFront] = useState(false);
  const clip = (wantFront && front) || whole;
  const onFront = clip !== whole;
  const offset = front?.offsetMs ?? 0;
  /** Where the other camera goes on, and whether it plays. */
  const [start, setStart] = useState<{ at: number; play: boolean } | null>(
    null,
  );
  /** The windshield video starts this many seconds later. */
  const [late, setLate] = useState(0);
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(() => setLate(0), LATE_MS);
    return () => clearTimeout(timer);
  }, [late]);
  const file = external
    ? decodeURI(clip.videoUrl.replace('file://', ''))
    : clip.path;
  const source = external ? clip.videoUrl : BASE_URL + clip.videoUrl;

  const send = (command: string, args: number[] = []) => {
    const node = findNodeHandle(view.current);
    if (node) UIManager.dispatchViewManagerCommand(node, command, args);
  };

  // Another clip starts from nothing, in the same render, so the last one's bar never shows over it.
  const [playing, setPlaying] = useState(source);
  const [of, setOf] = useState(keyOf(whole));
  if (playing !== source) {
    setPlaying(source);
    // A new clip starts at its beginning; the other camera of the same one where this one was.
    const same = keyOf(whole) === of;
    setOf(keyOf(whole));
    if (!same) {
      setStart(null);
      setLate(0);
    }
    setProgress(same && start ? { ...STILL, position: start.at } : STILL);
    setStatus('loading');
    setSidecar(null);
    setShown(true);
  }
  const { eventUrl, filename } = clip;
  useEffect(() => {
    if (external) return;
    const abort = new AbortController();
    recordingsApi
      .sidecar({ eventUrl, filename } as Clip, abort.signal)
      .then(s => !abort.signal.aborted && setSidecar(s))
      .catch(() => undefined);
    return () => abort.abort();
  }, [eventUrl, filename, external]);

  // Without a choice of its own yet, sound follows whether clips are recorded with it.
  useEffect(() => {
    if (remembered(MUTED) !== null) return;
    recordingApi
      .audio()
      .then(a => remembered(MUTED) === null && setMuted(!a?.enabled))
      .catch(() => undefined);
  }, []);

  const going = progress.playing;
  useEffect(() => {
    if (!shown || !going || held) return;
    const timer = setTimeout(() => setShown(false), HIDE_AFTER);
    return () => clearTimeout(timer);
  }, [shown, going, held, touched]);

  const touch = () => {
    setShown(true);
    setTouched(n => n + 1);
  };
  const pick = (q: Quadrant) => {
    // The camera already shown goes back to all four.
    const next = q === quadrant ? 'ALL' : q;
    remember(QUADRANT, next);
    setQuadrant(next);
    touch();
  };
  /** The same moment on the other camera. */
  const switchCamera = () => {
    const { position, playing: play } = progress;
    const at = Math.max(0, position + (onFront ? offset : -offset));
    // Paused, the player only draws a picture after a seek, and 0 is none.
    setStart({ at: play ? at : Math.max(1, at), play });
    setLate(onFront ? 0 : Math.max(0, Math.round((offset - position) / 1000)));
    setWantFront(!onFront);
    touch();
  };
  const retry = () => {
    setStatus('loading');
    send('retry');
  };
  const moved = (p: Progress) => {
    if (playhead)
      playhead.current = p.playing
        ? Math.max(0, p.position + (onFront ? offset : 0))
        : null;
    setProgress(old =>
      old.position === p.position &&
      old.duration === p.duration &&
      old.playing === p.playing
        ? old
        : p,
    );
  };
  useEffect(
    () => () => {
      if (playhead) playhead.current = null;
    },
    [source, playhead],
  );

  const legend = LEGEND.flatMap(kind => {
    const count = sidecar?.stats?.[kind] ?? 0;
    return count > 0 ? [tr(`player.legend_${kind}`, { count })] : [];
  }).join(' · ');
  const button = (
    icon: IconName,
    label: string,
    onPress: (() => void) | undefined,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={() => {
        touch();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        !onPress && styles.off,
      ]}
    >
      <Icon placed name={icon} size={24} color={INK} />
    </Pressable>
  );
  const layout = sidecar?.layout === 'dashcam' ? 'dashcam' : 'quadrant';

  return (
    <View style={[styles.frame, style]}>
      <NativeVideo
        ref={view}
        style={StyleSheet.absoluteFill}
        source={source}
        sidecar={sidecar ? JSON.stringify(sidecar) : null}
        start={start}
        quadrant={external || onFront ? 'ALL' : quadrant}
        muted={muted}
        active={active}
        onReady={e => {
          setStatus('ready');
          moved(e.nativeEvent);
          if (!onFront) onDuration?.(e.nativeEvent.duration);
        }}
        onTime={e => status !== 'loading' && moved(e.nativeEvent)}
        onEnd={() => (onNext ? onNext() : setShown(true))}
        onFail={() => setStatus('failed')}
        onPress={() => (shown ? setShown(false) : touch())}
        onPick={e =>
          !external && !onFront && pick(e.nativeEvent.quadrant as Quadrant)
        }
      />
      <PrivateCover />
      {status === 'failed' && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.cover]}
        />
      )}
      <Animated.View
        pointerEvents={shown ? 'box-none' : 'none'}
        importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
        style={[StyleSheet.absoluteFill, { opacity: fade }]}
      >
        <View pointerEvents="box-none" style={styles.top}>
          {full && button('back', tr('common.cd_back'), () => onFull(false))}
          {!external && !onFront && (
            <View style={[styles.glass, styles.quadrants]}>
              {QUADRANTS.map(q => (
                <Pressable
                  key={q}
                  accessibilityRole="button"
                  accessibilityLabel={tr(`player.quadrant_${q.toLowerCase()}`)}
                  accessibilityState={{ selected: q === quadrant }}
                  onPress={() => pick(q)}
                  style={({ pressed }) => [
                    styles.quadrant,
                    q === quadrant ? styles.quadrantOn : styles.quadrantOff,
                    pressed && styles.pressed,
                  ]}
                >
                  <Icon
                    name={`${layout}_${q.toLowerCase()}` as IconName}
                    size={24}
                    color={INK}
                  />
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.titles} pointerEvents="none">
            {full && (
              <>
                <Text numberOfLines={1} style={[styles.title, medium]}>
                  {title}
                </Text>
                <Text numberOfLines={1} style={styles.small}>
                  {clipSize(clip.size)}
                  {showName && ` · ${clip.filename}`}
                </Text>
              </>
            )}
          </View>
          {front && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('recordings.timeline_source_switch')}
              accessibilityValue={{
                text: tr(onFront ? 'tlview.sourceOem' : 'tlview.sourceMosaic'),
              }}
              disabled={status === 'loading'}
              onPress={switchCamera}
              style={({ pressed }) => [
                styles.glass,
                styles.source,
                pressed && styles.pressed,
              ]}
            >
              <Icon name="swap_horiz" size={24} color={INK} />
              <Text style={styles.sourceText}>
                {tr(onFront ? 'tlview.sourceOem' : 'tlview.sourceMosaic')}
              </Text>
            </Pressable>
          )}
          {button(
            muted ? 'volume_off' : 'volume_on',
            tr(muted ? 'player.unmute' : 'player.mute_audio'),
            () => {
              remember(MUTED, String(!muted));
              setMuted(!muted);
            },
          )}
          {button(
            full ? 'fullscreen_exit' : 'fullscreen',
            tr(full ? 'player.minimize' : 'player.maximize'),
            () => onFull(!full),
          )}
        </View>
        {status === 'ready' && (
          <View pointerEvents="box-none" style={styles.middle}>
            <View style={[styles.glass, styles.play]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr(going ? 'player.pause' : 'player.play')}
                onPress={() => {
                  touch();
                  send(going ? 'pause' : 'play');
                }}
                style={({ pressed }) => [
                  styles.playTouch,
                  pressed && styles.pressed,
                ]}
              >
                <Icon
                  name={going ? 'rec_ic_pause' : 'rec_ic_play'}
                  size={32}
                  color={INK}
                />
              </Pressable>
            </View>
          </View>
        )}
        <View pointerEvents="box-none" style={styles.bottom}>
          <Text numberOfLines={1} style={[styles.small, styles.legend]}>
            {legend || (external ? '' : tr('player.no_events'))}
          </Text>
          <View style={[styles.controls, PLACED]}>
            {button('chevron_left', tr('player.prev'), onPrevious)}
            <Text style={styles.time}>{clockAt(progress.position)}</Text>
            <ScrubBar
              position={progress.position}
              duration={progress.duration}
              sidecar={sidecar}
              color={t.primary}
              height={48}
              label={title}
              onSeek={ms => {
                setProgress(p => ({ ...p, position: ms }));
                send('seek', [ms]);
              }}
              onHold={setHeld}
            />
            <Text style={styles.time}>{clockAt(progress.duration)}</Text>
            {button('chevron_right', tr('player.next'), onNext)}
          </View>
        </View>
      </Animated.View>
      {late > 0 && (
        <View pointerEvents="none" style={styles.late}>
          <View style={[styles.glass, styles.lateFace]}>
            <Text accessibilityLiveRegion="polite" style={styles.sourceText}>
              {tr('events.front_starts_later', { seconds: late })}
            </Text>
          </View>
        </View>
      )}
      {status === 'loading' && (
        // Black, so the last clip's picture isn't behind it.
        <View pointerEvents="none" style={[styles.middle, styles.cover]}>
          <Spinner instant size={48} />
          <Text style={styles.buffering}>{tr('player.buffering')}</Text>
        </View>
      )}
      {status === 'failed' && (
        <View pointerEvents="box-none" style={styles.middle}>
          <View style={styles.panel}>
            <Text style={styles.failTitle}>{tr('player.error_title')}</Text>
            <Text style={styles.failText}>{tr('player.error_body')}</Text>
            <Text style={styles.failText}>
              {tr('player.error_decoder_hint')}
            </Text>
            <View style={styles.failActions}>
              {[
                { label: tr('player.retry'), onPress: retry },
                ...(file
                  ? [
                      {
                        label: tr('player.play_with_chooser'),
                        onPress: () => void openElsewhere(file),
                      },
                    ]
                  : []),
                ...(onNext
                  ? [{ label: tr('player.video_player_next'), onPress: onNext }]
                  : []),
              ].map(a => (
                <Pressable
                  key={a.label}
                  accessibilityRole="button"
                  onPress={a.onPress}
                  style={[
                    styles.failButton,
                    { backgroundColor: t.primaryContainer },
                  ]}
                >
                  <Text
                    style={[
                      styles.failLabel,
                      medium,
                      { color: t.onPrimaryContainer },
                    ]}
                  >
                    {a.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const STILL: Progress = { position: 0, duration: 0, playing: false };

const styles = StyleSheet.create({
  frame: { backgroundColor: '#000000', overflow: 'hidden' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    paddingBottom: 16,
    experimental_backgroundImage: `linear-gradient(to bottom, ${SCRIM}, transparent)`,
  },
  glass: { backgroundColor: GLASS, borderWidth: 1, borderColor: STROKE },
  quadrants: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 2,
  },
  quadrant: {
    width: 44,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quadrantOn: { backgroundColor: 'rgba(255, 255, 255, 0.25)' },
  quadrantOff: { opacity: 0.55 },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    marginEnd: 6,
    borderRadius: 24,
    paddingHorizontal: 12,
  },
  sourceText: { color: INK, fontSize: 14 },
  late: {
    position: 'absolute',
    top: 72,
    start: 0,
    end: 0,
    alignItems: 'center',
  },
  lateFace: {
    height: 48,
    justifyContent: 'center',
    borderRadius: 24,
    paddingHorizontal: 16,
  },
  titles: { flex: 1, marginStart: 12, marginEnd: 4 },
  title: { color: INK, fontSize: 15 },
  small: { color: INK_SOFT, fontSize: 12 },
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.4 },
  pressed: { backgroundColor: 'rgba(255, 255, 255, 0.25)' },
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  play: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cover: { backgroundColor: '#000000' },
  playTouch: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    paddingHorizontal: 4,
    paddingTop: 16,
    paddingBottom: 2,
    experimental_backgroundImage: `linear-gradient(to top, ${SCRIM}, transparent)`,
  },
  legend: { textAlign: 'right', paddingHorizontal: 12 },
  controls: { flexDirection: 'row', alignItems: 'center', height: 48 },
  time: {
    minWidth: 36,
    marginHorizontal: 4,
    textAlign: 'center',
    color: INK,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  buffering: { marginTop: 12, color: INK, fontSize: 14 },
  panel: {
    width: 320,
    maxWidth: '100%',
    alignItems: 'center',
    padding: 24,
    borderRadius: 16,
    backgroundColor: 'rgba(28, 27, 31, 0.9)',
  },
  failTitle: { color: INK, fontSize: 18, textAlign: 'center' },
  failText: {
    marginTop: 8,
    color: INK_SOFT,
    fontSize: 14,
    textAlign: 'center',
  },
  failActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  failButton: {
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  failLabel: { fontSize: 14 },
});
