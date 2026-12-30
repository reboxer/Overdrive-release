// Browser: hold to talk through the car's speakers, and listen to the cabin.
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import SliderTrack from '@components/forms/SliderTrack';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import {
  toggleListening,
  useCabinAudio,
} from '@features/cabinAudio/cabinAudio';
import { two } from '@lib/values';
import {
  PAUSED,
  carStateOf,
  changeVoice,
  pressTalk,
  releaseTalk,
  say,
  useCommunicate,
} from './communicateStore';
import { MAX_TALK_MS } from './talkSession';
import { END } from '@theme/sides';
import { HeadphonesIcon, MicIcon, Volume1Icon } from '@components/icons/lucide';
const BUTTON = 164;
const LAST_SECONDS = 5;

function ListenButton() {
  const t = usePageColors();
  const state = useCabinAudio(s => s.state);
  const talking = useCommunicate(s => s.talk !== 'idle');
  const s = useCommunicate(x => x.status);
  const possible = !!s?.listenerReady || s?.listenerState === 'car_off';
  const off = state === 'idle' && (!possible || talking);
  const label = say(
    {
      idle: 'listen',
      connecting: 'listener_starting',
      waiting: 'listener_waiting',
      live: 'stop_listening',
      paused: 'listening_paused',
    }[state],
  );
  const color =
    state === 'live'
      ? t.primary
      : state === 'idle'
      ? t.onSurfaceVariant
      : t.warning;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={off ? s?.listenerReason : undefined}
      aria-pressed={state !== 'idle'}
      disabled={off}
      onPress={toggleListening}
      style={[
        styles.listen,
        {
          borderColor: state === 'idle' ? t.outlineVariant : color,
          backgroundColor: state === 'live' ? t.primarySoft : t.well,
        },
        off && styles.dim,
      ]}
    >
      <LineIcon icon={HeadphonesIcon} size={16} color={color} />
      <Text style={[styles.small, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** Real press and release events: a tap must not count, and a release anywhere ends it. */
function TalkButton({ ready }: { ready: boolean }) {
  const t = usePageColors();
  const talk = useCommunicate(s => s.talk);
  const [pointer, setPointer] = useState<number | null>(null);
  useEffect(() => {
    if (pointer === null) return;
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      setPointer(null);
      releaseTalk(e.type === 'pointercancel' ? 'cancelled' : 'released');
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [pointer]);
  const [color, ring, back] =
    talk === 'live'
      ? [t.bad, t.badSoft, t.badSoft]
      : talk === 'connecting'
      ? [t.warning, t.warningSoft, t.wellStrong]
      : ready
      ? [t.primary, 'transparent', t.wellStrong]
      : [t.outline, 'transparent', t.well];
  const events = {
    onPointerDown: e => {
      const { button, pointerId } = e.nativeEvent;
      if (button !== 0 || pointer !== null || !ready) return;
      setPointer(pointerId);
      pressTalk();
    },
    // A long press must not open the browser's menu.
    onContextMenu: (e: Event) => e.preventDefault(),
  } as ViewProps;
  return (
    <View
      {...events}
      accessible
      accessibilityRole="button"
      accessibilityLabel={say('hold_to_talk')}
      accessibilityState={{ disabled: !ready && talk === 'idle' }}
      style={[
        styles.talk,
        HOLDABLE,
        { backgroundColor: back, borderColor: ring },
      ]}
    >
      <View
        style={[
          styles.ring,
          { borderColor: talk === 'idle' && !ready ? t.outlineVariant : color },
        ]}
      >
        <LineIcon icon={MicIcon} size={64} color={color} />
      </View>
    </View>
  );
}
// Not in React Native's types: no scrolling, zooming or selecting by a hold.
const HOLDABLE = {
  touchAction: 'none',
  userSelect: 'none',
  WebkitTouchCallout: 'none',
} as ViewStyle;

/** What the button says under it: a title, why, and what to do. */
function useTalkText(): [string, string?, string?] {
  const {
    status: s,
    talk,
    ended,
    voiceSaving,
  } = useCommunicate(
    useShallow(s => ({
      status: s.status,
      talk: s.talk,
      ended: s.ended,
      voiceSaving: s.voiceSaving,
    })),
  );
  if (talk === 'live') return [say('live')];
  if (talk === 'connecting') return [say('connecting')];
  if (ended) return [ended.title, ended.text];
  if (!s) return [say('checking_car')];
  const car = carStateOf(s);
  if (car === 'unreachable')
    return [
      say('car_unreachable'),
      s.audioReason || say('offline_reason'),
      s.audioGuidance || say('offline_guidance'),
    ];
  if (car !== 'off' && s.audioReady)
    return [say(voiceSaving ? 'saving_output' : 'hold_to_talk')];
  const title =
    car === 'off'
      ? 'car_off'
      : s.audioState === 'busy' || s.audioState === PAUSED
      ? 'talk_unavailable'
      : 'setup_required';
  return [say(title), s.audioReason || say('car_unavailable'), s.audioGuidance];
}

function VoiceLevelRows() {
  const t = usePageColors();
  const { voice, voiceSaving, voiceNote, talk, status } = useCommunicate(
    useShallow(s => ({
      voice: s.voice,
      voiceSaving: s.voiceSaving,
      voiceNote: s.voiceNote,
      talk: s.talk,
      status: s.status,
    })),
  );
  const [dragged, setDragged] = useState<number | null>(null);
  const off =
    !voice || voiceSaving || talk !== 'idle' || status?.reachable === false;
  const own = !!voice?.outputLevelOverrideEnabled;
  const level = dragged ?? voice?.outputLevel ?? 70;
  const small = [styles.small, { color: t.onSurfaceVariant }];
  return (
    <View style={styles.voice}>
      <View style={styles.between}>
        <Text style={small}>{say('output_override')}</Text>
        <Toggle
          label={say('output_override')}
          value={own}
          disabled={off}
          onChange={on => changeVoice({ outputLevelOverrideEnabled: on })}
        />
      </View>
      <View style={[styles.level, !own && styles.dim]}>
        <LineIcon icon={Volume1Icon} size={18} color={t.onSurfaceVariant} />
        <SliderTrack
          label={say('output_level')}
          min={0}
          max={100}
          step={5}
          value={level}
          disabled={off || !own}
          onChange={setDragged}
          onRelease={outputLevel => {
            setDragged(null);
            changeVoice({ outputLevel });
          }}
          style={styles.flex}
        />
        <Text style={[styles.percent, { color: t.primary }]}>{level}%</Text>
      </View>
      <Text
        accessibilityLiveRegion="polite"
        style={[
          styles.note,
          {
            color:
              voiceNote.tone === 'good'
                ? t.online
                : voiceNote.tone === 'bad'
                ? t.bad
                : t.onSurfaceVariant,
          },
        ]}
      >
        {voiceNote.text}
      </Text>
    </View>
  );
}

const clock = (ms: number) => `0:${two(Math.min(30, Math.floor(ms / 1000)))}`;

export default function TalkCard() {
  const t = usePageColors();
  const { status, talk, elapsedMs, level, voiceSaving } = useCommunicate(
    useShallow(s => ({
      status: s.status,
      talk: s.talk,
      elapsedMs: s.elapsedMs,
      level: s.level,
      voiceSaving: s.voiceSaving,
    })),
  );
  const [title, why, how] = useTalkText();
  const live = talk === 'live';
  const ready =
    talk === 'idle' &&
    !!status?.audioReady &&
    status.carState !== 'off' &&
    !voiceSaving;
  const left = Math.ceil((MAX_TALK_MS - elapsedMs) / 1000);
  return (
    <WCard
      icon={MicIcon}
      fold="never"
      title={say('talk')}
      headerEnd={<ListenButton />}
      style={styles.flex}
    >
      <View style={styles.stage}>
        <TalkButton ready={ready} />
        <View accessibilityLiveRegion="polite" style={styles.state}>
          <Text
            style={[
              styles.title,
              {
                color: live ? t.bad : t.onSurface,
                fontSize: sizes.fs.title,
              },
            ]}
          >
            {title}
          </Text>
          {!!why && (
            <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
              {why}
            </Text>
          )}
          {!!how && (
            <Text style={[styles.text, { color: t.primary }]}>{how}</Text>
          )}
        </View>
        <View
          accessibilityLabel={say('mic_level')}
          style={[
            styles.meter,
            { backgroundColor: t.wellStrong, opacity: live ? 1 : 0 },
          ]}
        >
          <View
            style={[
              styles.loud,
              { backgroundColor: t.bad, width: `${level * 100}%` },
            ]}
          />
        </View>
        <Text style={[styles.time, { color: t.onSurfaceVariant }]}>
          {clock(elapsedMs)} / {clock(MAX_TALK_MS)}
        </Text>
        <View style={styles.countdown}>
          {live && left <= LAST_SECONDS && (
            <Text
              accessibilityLiveRegion="assertive"
              style={[
                styles.left,
                { color: t.bad, backgroundColor: t.badSoft },
              ]}
            >
              {left}
            </Text>
          )}
        </View>
        <VoiceLevelRows />
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  dim: { opacity: 0.5 },
  small: { fontSize: 12, fontWeight: '600' },
  listen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 17,
  },
  stage: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  talk: {
    width: BUTTON + 16,
    height: BUTTON + 16,
    padding: 7,
    borderWidth: 8,
    borderRadius: BUTTON,
  },
  ring: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: BUTTON,
  },
  state: {
    alignItems: 'center',
    gap: 6,
    maxWidth: 480,
    minHeight: 88,
    marginTop: 20,
  },
  title: { fontWeight: '700', textAlign: 'center' },
  text: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  meter: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 300,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  loud: { height: '100%' },
  time: { marginTop: 14, fontSize: 14, fontVariant: ['tabular-nums'] },
  countdown: { height: 42, marginTop: 8 },
  left: {
    width: 42,
    borderRadius: 21,
    overflow: 'hidden',
    fontSize: 20,
    lineHeight: 42,
    fontWeight: '800',
    textAlign: 'center',
  },
  voice: { width: '100%', maxWidth: 320, marginTop: 8, gap: 6 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  level: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  percent: {
    minWidth: 42,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: END,
  },
  note: { minHeight: 16, fontSize: 11, lineHeight: 15, textAlign: END },
});
