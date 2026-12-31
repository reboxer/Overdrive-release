// The timeline's picture with what lies over it: the controls, the source and object chips and the gap card.
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Spinner from '@components/feedback/Spinner';
import Icon from '@components/icons/Icon';
import VolumeSlider from '@components/media/VolumeSlider';
import PrivateCover from '@components/privacy/PrivateCover';
import type { IconName } from '@components/icons/Icon';
import { useFade } from '@hooks/useFade';
import { tr } from '@i18n/useT';
import { medium } from '@theme/fonts';
import Engine from './engine/Engine';
import { useView, type Session } from './session';
import { shareClip } from './share';
import SpeedMenu, { type Anchor } from './SpeedMenu';
import { useSound } from './useSound';

const INK = '#FFFFFF';
const GLASS = 'rgba(10, 20, 16, 0.65)';
const STROKE = 'rgba(255, 255, 255, 0.14)';
const PRESS = 'rgba(255, 255, 255, 0.25)';
/** The accent over the glass, dark in both themes. */
const ACCENT = '#5DDBB6';
const FADE = 200;
const HIDE_AFTER = 5000;
const PILL = 84;
/** The volume slider's part of the controls. */
const VOLUME = 126;

const CHIP_ICON: Record<string, IconName> = {
  person: 'person',
  vehicle: 'directions_car',
  bike: 'pedal_bike',
  animal: 'pets',
  deterrent: 'warning',
  road_pothole: 'hazard_pothole',
  road_breaker: 'hazard_breaker',
  road_rough: 'hazard_rough',
};
const chipIcon = (kind: string) =>
  CHIP_ICON[kind] ?? (kind.startsWith('road_') ? 'hazard_unknown' : 'sentry');

function Control({
  icon,
  label,
  onPress,
  style,
  size = 30,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(`tlview.${label}`)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        style,
        pressed && styles.pressed,
      ]}
    >
      <Icon placed name={icon} size={size} color={INK} />
    </Pressable>
  );
}

/** Up while something else needs them, else for a while after a touch. */
function useControls(stay: boolean) {
  const [on, setOn] = useState(true);
  const [touched, setTouched] = useState(0);
  useEffect(() => {
    setOn(true);
    if (stay) return;
    const timer = setTimeout(() => setOn(false), HIDE_AFTER);
    return () => clearTimeout(timer);
  }, [stay, touched]);
  return [on, () => setTouched(Date.now())] as const;
}

export default function Picture({
  session,
  width,
  height,
  shown,
  full,
  onFull,
}: {
  session: Session;
  width: number;
  height: number;
  shown: boolean;
  full: boolean;
  onFull: (full: boolean) => void;
}) {
  const v = useView(session, x => ({
    playing: x.playing,
    running: x.running,
    buffering: x.buffering,
    speed: x.speed,
    skipQuiet: x.skipQuiet,
    continueNext: x.continueNext,
    prefer: x.prefer,
    compose: x.compose,
    composable: x.composable,
    source: x.source,
    chip: x.chip,
    gap: x.gap,
    next: x.next,
    stale: x.stale,
    empty: x.empty,
  }));
  const sound = useSound(shown);
  const [menu, setMenu] = useState<Anchor | null>(null);
  const [pill, setPill] = useState(0);
  const [chipWidth, setChipWidth] = useState(0);
  const speedButton = useRef<View>(null);
  const [controls, touch] = useControls(!v.running || !!menu);
  const fade = useFade(controls, FADE, 1);

  const fast = v.speed > 1 || v.skipQuiet;
  // Skip quiet driving picks the speed itself.
  const rate = v.skipQuiet ? tr('tlview.speedAuto') : `${v.speed}×`;
  // A small picture: the whole bar shrinks, so no button is cut off.
  const fit = pill > 0 ? Math.min(1, Math.max(0, width - 16) / pill) : 1;
  const card = !!v.gap || !!v.next;
  // No room beside the controls: the chip rises above them.
  const lifted =
    controls && width > 0 && width < pill * fit + 2 * (chipWidth + 12);
  return (
    <View
      // A mouse over it brings the controls back.
      onPointerMove={touch}
      onTouchStart={touch}
      style={[styles.box, { width, height }, full && styles.square]}
    >
      <Engine
        ref={session.setEngine}
        onEvent={e => (e.type === 'touch' ? touch() : session.events.on(e))}
        shown={shown}
        speed={v.speed}
        skipQuiet={v.skipQuiet}
        continueNext={v.continueNext}
        prefer={v.prefer}
        compose={v.compose}
        composable={v.composable}
        muted={sound.muted}
        volume={sound.volume}
        // The cameras' corners meet where the card sits.
        names={!card && !v.empty}
        controls={controls}
        style={[StyleSheet.absoluteFill, v.stale && styles.stale]}
      />
      <PrivateCover />
      {v.empty && !card && (
        <View style={styles.centre} pointerEvents="none">
          <Text style={styles.empty}>{v.empty}</Text>
        </View>
      )}
      {card && (
        <View style={styles.centre} pointerEvents="box-none">
          <View style={[styles.glass, styles.gap]}>
            {v.gap && (
              <Text
                accessibilityLiveRegion="polite"
                numberOfLines={2}
                style={styles.gapText}
              >
                {v.gap}
              </Text>
            )}
            {v.next && (
              <Pressable
                accessibilityRole="button"
                onPress={() => session.toNext()}
                android_ripple={{ color: PRESS }}
                style={styles.next}
              >
                <Text numberOfLines={1} style={[styles.nextText, medium]}>
                  {v.next.text}
                </Text>
                <Icon name="tl_ic_skip_next" size={26} color={ACCENT} />
              </Pressable>
            )}
          </View>
        </View>
      )}
      {v.buffering && (
        <View style={styles.centre} pointerEvents="none">
          <Spinner instant size={48} color={INK} />
        </View>
      )}
      {v.source && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${tr('tlview.sourceSwitch')}, ${v.source}`}
          onPress={() => session.source.next()}
          android_ripple={{ color: PRESS }}
          style={[styles.glass, styles.source]}
        >
          <Text numberOfLines={1} style={styles.chipText}>
            {v.source}
          </Text>
        </Pressable>
      )}
      {v.chip && (
        <View
          pointerEvents="none"
          onLayout={e => setChipWidth(e.nativeEvent.layout.width)}
          style={[styles.glass, styles.chip, lifted && styles.chipLifted]}
        >
          <Icon name={chipIcon(v.chip.kind)} size={18} color={INK} />
          <Text numberOfLines={1} style={[styles.chipText, styles.numbers]}>
            {v.chip.text}
          </Text>
        </View>
      )}
      <Animated.View
        pointerEvents={controls ? 'box-none' : 'none'}
        importantForAccessibility={controls ? 'auto' : 'no-hide-descendants'}
        style={[styles.bar, { opacity: fade }]}
      >
        <View
          onLayout={e => setPill(e.nativeEvent.layout.width)}
          style={[styles.glass, styles.pill, { transform: [{ scale: fit }] }]}
        >
          <Control
            icon="tl_ic_skip_prev"
            label="ariaPrev"
            onPress={() => session.step(-1)}
          />
          <Control
            icon={v.playing ? 'rec_ic_pause' : 'rec_ic_play'}
            label={v.playing ? 'ariaPause' : 'ariaPlay'}
            size={36}
            onPress={() => session.togglePlay()}
            style={styles.play}
          />
          <Control
            icon="tl_ic_skip_next"
            label="ariaNext"
            onPress={() => session.step(1)}
          />
          <Control
            icon={full ? 'fullscreen_exit' : 'fullscreen'}
            label={full ? 'exitFullscreen' : 'fullscreen'}
            onPress={() => onFull(!full)}
            style={styles.apart}
          />
          <Control
            icon="share"
            label="share"
            onPress={() => shareClip(session.playing)}
          />
          <Pressable
            ref={speedButton}
            accessibilityRole="button"
            accessibilityLabel={tr('tlview.ariaSpeed', { speed: rate })}
            onPress={() =>
              speedButton.current?.measureInWindow((x, y, w) =>
                setMenu({ x, y, width: w }),
              )
            }
            style={({ pressed }) => [
              styles.speed,
              styles.apart,
              pressed && styles.pressed,
            ]}
          >
            {fast && <View style={styles.speedFace} />}
            <Text
              numberOfLines={1}
              style={[styles.speedText, medium, fast && styles.accent]}
            >
              {rate}
            </Text>
          </Pressable>
          {sound.setVolume && width >= 560 && (
            <View style={styles.volume}>
              <VolumeSlider
                value={sound.muted ? 0 : sound.volume}
                width={VOLUME - 26}
                color={ACCENT}
                rail="rgba(255, 255, 255, 0.3)"
                label={tr('tlview.volumeTitle')}
                onChange={sound.setVolume}
              />
            </View>
          )}
        </View>
      </Animated.View>
      {menu && (
        <SpeedMenu
          anchor={menu}
          session={session}
          onClose={() => setMenu(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#000000' },
  square: { borderRadius: 0 },
  stale: { opacity: 0.28 },
  glass: { backgroundColor: GLASS, borderWidth: 1, borderColor: STROKE },
  centre: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  empty: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 16,
    textAlign: 'center',
  },
  gap: { minWidth: 240, paddingVertical: 4, borderRadius: 16 },
  gapText: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    color: INK,
    fontSize: 16,
    textAlign: 'center',
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 8,
    minHeight: 56,
    marginHorizontal: 4,
    paddingStart: 16,
    paddingEnd: 12,
    borderRadius: 14,
    overflow: 'hidden',
  },
  nextText: { color: ACCENT, fontSize: 16 },
  source: {
    position: 'absolute',
    top: 8,
    end: 8,
    height: 56,
    maxWidth: 240,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  chip: {
    position: 'absolute',
    end: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    maxWidth: 220,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  chipLifted: { bottom: 16 + PILL + 8 },
  chipText: { flexShrink: 1, color: INK, fontSize: 15 },
  numbers: { fontVariant: ['tabular-nums'] },
  bar: {
    position: 'absolute',
    // Wider than the picture, so the controls keep their own width to shrink from.
    start: -400,
    end: -400,
    bottom: 16,
    alignItems: 'center',
  },
  pill: {
    // Controls of time run the same way in every language.
    direction: 'ltr',
    transformOrigin: 'bottom',
    flexDirection: 'row',
    alignItems: 'center',
    height: PILL,
    paddingHorizontal: 8,
    borderRadius: PILL / 2,
  },
  control: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 32,
  },
  pressed: { backgroundColor: PRESS, transform: [{ scale: 0.97 }] },
  play: {
    width: 76,
    height: 76,
    marginHorizontal: 6,
    borderRadius: 38,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  apart: { marginStart: 4 },
  speed: {
    minWidth: 64,
    maxWidth: 132,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 32,
  },
  speedFace: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    start: 4,
    end: 4,
    borderRadius: 20,
    backgroundColor: 'rgba(93, 219, 182, 0.2)',
  },
  speedText: { color: INK, fontSize: 17, fontVariant: ['tabular-nums'] },
  accent: { color: ACCENT },
  volume: { marginStart: 6, marginEnd: 20 },
});
