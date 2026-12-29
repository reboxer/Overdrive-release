// Car: the timeline's picture with what lies over it: the controls, the source and object chips and the gap card.
import React, { useRef, useState } from 'react';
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
import { useFade } from '@hooks/useFade';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import { timeline, useTimeline } from './native';
import NativeVideo from './NativeVideo';
import SpeedMenu, { type Anchor } from './SpeedMenu';

const INK = '#FFFFFF';
const GLASS = 'rgba(10, 20, 16, 0.65)';
const STROKE = 'rgba(255, 255, 255, 0.14)';
const PRESS = 'rgba(255, 255, 255, 0.25)';
/** The accent over the glass, dark in both themes. */
const ACCENT = '#5DDBB6';
const FADE = 200;
const PILL = 84;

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

async function share() {
  timeline.keepControls();
  const problem = await timeline.share(tr('recordings.action_share'));
  if (problem && problem !== 'busy')
    showToast(
      tr(`recordings.timeline_share_${problem}`),
      problem === 'failed' ? 'error' : 'info',
    );
}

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
      accessibilityLabel={tr(label)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        style,
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={size} color={INK} />
    </Pressable>
  );
}

export default function Picture({
  width,
  full,
  onFull,
}: {
  width: number;
  full: boolean;
  onFull: (full: boolean) => void;
}) {
  const playing = useTimeline(s => s.playing);
  const buffering = useTimeline(s => s.buffering);
  const controls = useTimeline(s => s.controls);
  const source = useTimeline(s => s.source);
  const chip = useTimeline(s => s.chip);
  const gap = useTimeline(s => s.gap);
  const gapNext = useTimeline(s => s.gapNext);
  const empty = useTimeline(s => s.empty);
  const speed = useTimeline(s => s.speed);
  const [menu, setMenu] = useState<Anchor | null>(null);
  const [pill, setPill] = useState(0);
  const [chipWidth, setChipWidth] = useState(0);
  const speedButton = useRef<View>(null);
  const shown = useFade(controls, FADE, 1);
  const closeMenu = () => setMenu(null);

  const fast = speed.rate > 1 || speed.skipQuiet;
  // Skip quiet driving picks the speed itself.
  const rate = speed.skipQuiet
    ? tr('recordings.timeline_speed_auto')
    : `${speed.rate}×`;
  // A small picture: the whole bar shrinks, so no button is cut off.
  const fit = pill > 0 ? Math.min(1, Math.max(0, width - 16) / pill) : 1;
  // No room beside the controls: the chip rises above them.
  const lifted =
    controls && width > 0 && width < pill * fit + 2 * (chipWidth + 12);
  return (
    <View style={[styles.box, { width }]}>
      <NativeVideo style={StyleSheet.absoluteFill} />
      {empty && !gap && !gapNext && (
        <View style={styles.centre} pointerEvents="none">
          <Text style={styles.empty}>{empty}</Text>
        </View>
      )}
      {(gap || gapNext) && (
        <View style={styles.centre} pointerEvents="box-none">
          <View style={[styles.glass, styles.gap]}>
            {gap && (
              <Text
                accessibilityLiveRegion="polite"
                numberOfLines={2}
                style={styles.gapText}
              >
                {gap}
              </Text>
            )}
            {gapNext && (
              <Pressable
                accessibilityRole="button"
                onPress={() => timeline.toNextFootage()}
                android_ripple={{ color: PRESS }}
                style={styles.gapNext}
              >
                <Text numberOfLines={1} style={[styles.gapNextText, medium]}>
                  {gapNext}
                </Text>
                <Icon name="tl_ic_skip_next" size={26} color={ACCENT} />
              </Pressable>
            )}
          </View>
        </View>
      )}
      {buffering && (
        <View style={styles.centre} pointerEvents="none">
          <Spinner instant size={48} color={INK} />
        </View>
      )}
      {source && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('recordings.timeline_gap_fmt', {
            reason: tr('recordings.timeline_source_switch'),
            source,
          })}
          onPress={() => timeline.switchSource()}
          android_ripple={{ color: PRESS }}
          style={[styles.glass, styles.source]}
        >
          <Text numberOfLines={1} style={styles.chipText}>
            {source}
          </Text>
        </Pressable>
      )}
      {chip && (
        <View
          pointerEvents="none"
          onLayout={e => setChipWidth(e.nativeEvent.layout.width)}
          style={[styles.glass, styles.chip, lifted && styles.chipLifted]}
        >
          <Icon
            name={
              CHIP_ICON[chip.kind] ??
              (chip.kind.startsWith('road_') ? 'hazard_unknown' : 'sentry')
            }
            size={18}
            color={INK}
          />
          <Text numberOfLines={1} style={[styles.chipText, styles.numbers]}>
            {chip.text}
          </Text>
        </View>
      )}
      <Animated.View
        pointerEvents={controls ? 'box-none' : 'none'}
        importantForAccessibility={controls ? 'auto' : 'no-hide-descendants'}
        style={[styles.bar, { opacity: shown }]}
      >
        <View
          onLayout={e => setPill(e.nativeEvent.layout.width)}
          style={[styles.glass, styles.pill, { transform: [{ scale: fit }] }]}
        >
          <Control
            icon="tl_ic_skip_prev"
            label="recordings.timeline_cd_prev_event"
            onPress={() => timeline.step(-1)}
          />
          <Control
            icon={playing ? 'rec_ic_pause' : 'rec_ic_play'}
            label={
              playing
                ? 'recordings.timeline_cd_pause'
                : 'recordings.timeline_cd_play'
            }
            size={36}
            onPress={() => timeline.togglePlay()}
            style={styles.play}
          />
          <Control
            icon="tl_ic_skip_next"
            label="recordings.timeline_cd_next_event"
            onPress={() => timeline.step(1)}
          />
          <Control
            icon={full ? 'fullscreen_exit' : 'fullscreen'}
            label={
              full
                ? 'recordings.timeline_cd_exit_fullscreen'
                : 'recordings.timeline_cd_fullscreen'
            }
            onPress={() => {
              timeline.keepControls();
              onFull(!full);
            }}
            style={styles.apart}
          />
          <Control
            icon="share"
            label="recordings.timeline_cd_share"
            onPress={share}
          />
          <Pressable
            ref={speedButton}
            accessibilityRole="button"
            accessibilityLabel={tr('recordings.timeline_cd_speed', { rate })}
            onPress={() =>
              speedButton.current?.measureInWindow((x, y, w, h) =>
                setMenu({ x, y, width: w, height: h }),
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
        </View>
      </Animated.View>
      {menu && <SpeedMenu anchor={menu} onClose={closeMenu} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#000000' },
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
  gapNext: {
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
  gapNextText: { color: ACCENT, fontSize: 16 },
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
});
