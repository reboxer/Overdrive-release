// Browser: what opens under the player's buttons (speed, keyboard shortcuts), and what it says while a clip opens.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import SliderTrack from '@components/forms/SliderTrack';
import Spinner from '@components/feedback/Spinner';
import { numberFormat } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { clamp } from '@lib/values';
import { usePageColors } from '@theme/colors';
import type { ClipStatus } from './clipPlayback';

const PRESETS = [0.1, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 8, 10];
const RATE = { min: 0.1, max: 10, step: 0.1 };
const rateText = (n: number) =>
  `${numberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(n)}×`;
/** In whole tenths. */
export const rateStep = (rate: number, by: number) =>
  clamp(Math.round(rate * 10) + by, RATE.min * 10, RATE.max * 10) / 10;

export function RateChip({
  rate,
  label,
  on,
  expanded,
  onPress,
}: {
  rate: number;
  label?: string;
  on: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label && `${label}, ${rateText(rate)}`}
      accessibilityState={
        expanded === undefined ? { selected: on } : { expanded }
      }
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: on ? t.secondaryContainer : t.well },
      ]}
    >
      <Text style={[styles.caption, styles.bold, { color: t.onSurface }]}>
        {rateText(rate)}
      </Text>
    </Pressable>
  );
}

export function SpeedPanel({
  value,
  onChange,
}: {
  value: number;
  onChange: (rate: number) => void;
}) {
  const step = (by: number, sign: string, label: string) => (
    <WButton
      secondary
      label={sign}
      hint={tr(label)}
      disabled={rateStep(value, by) === value}
      onPress={() => onChange(rateStep(value, by))}
    />
  );
  return (
    <View style={styles.panel}>
      <View style={styles.adjust}>
        {step(-1, '−', 'events.player_speed_slower')}
        <View style={styles.slider}>
          <SliderTrack
            {...RATE}
            value={value}
            label={tr('events.player_speed')}
            onChange={v => onChange(rateStep(v, 0))}
          />
        </View>
        {step(1, '+', 'events.player_speed_faster')}
      </View>
      {PRESETS.map(rate => (
        <RateChip
          key={rate}
          rate={rate}
          on={rate === value}
          onPress={() => onChange(rate)}
        />
      ))}
    </View>
  );
}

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

export function KeysPanel() {
  const t = usePageColors();
  return (
    <View style={styles.keys}>
      {KEYS.map(([keys, name]) => (
        <View key={name} style={styles.key}>
          <Text
            style={[
              styles.caption,
              styles.bold,
              styles.keyName,
              { color: t.onSurface },
            ]}
          >
            {keys}
          </Text>
          <Text style={[styles.caption, { color: t.onSurfaceVariant }]}>
            {tr(`events.shortcut_${name}`)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A clip that takes this long to open can be tried again. */
const RETRY_AFTER = 7000;

export function StatusBox({
  status,
  preview,
  onRetry,
}: {
  status: NonNullable<ClipStatus>;
  /** A picture of the clip is behind it. */
  preview: boolean;
  onRetry: () => void;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), RETRY_AFTER);
    return () => clearTimeout(timer);
  }, [status]);
  const failed = status === 'failed';
  return (
    <View pointerEvents="box-none" style={styles.over}>
      <View accessibilityLiveRegion="polite" style={styles.status}>
        {!failed && <Spinner instant size="small" />}
        <Text style={styles.white}>
          {tr(
            `events.clip_${
              status === 'opening' && preview ? 'preview' : status
            }`,
          )}
        </Text>
        {(failed || slow) && (
          <WButton secondary label={tr('common.retry')} onPress={onRetry} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { fontSize: 13 },
  bold: { fontWeight: '600' },
  chip: {
    minWidth: 48,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  adjust: {
    flexBasis: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  slider: { flex: 1, maxWidth: 420 },
  keys: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  key: {
    flexDirection: 'row',
    width: '50%',
    minWidth: 260,
    paddingVertical: 4,
  },
  keyName: { width: 96 },
  over: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '90%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  white: { flexShrink: 1, color: '#FFFFFF', fontSize: 14 },
});
