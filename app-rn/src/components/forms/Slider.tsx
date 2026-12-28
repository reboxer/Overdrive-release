// Shared: a range slider (.slider-control: value label, then a 120px track; the track fills on phones).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import SliderTrack from './SliderTrack';
import { useWebTokens } from '@theme/webTokens';
import { END, PLACED } from '@theme/sides';

export interface ValueSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** The value label (.slider-value). */
  label: string;
  /** Every move, like the input event. */
  onChange: (value: number) => void;
  /** Once at the end of a drag or tap, like the change event. */
  onRelease?: (value: number) => void;
  disabled?: boolean;
  /** End labels under the track (.slider-range-labels). */
  ends?: [string, string];
}

export default function Slider({
  value,
  min,
  max,
  step = 1,
  label,
  onChange,
  onRelease,
  disabled,
  ends,
}: ValueSliderProps) {
  const t = useWebTokens();
  const compact = useCompact();
  return (
    <View style={compact ? styles.full : undefined}>
      <View style={styles.control}>
        <Text
          style={[styles.value, { color: t.primary, fontSize: sizes.fs.label }]}
        >
          {label}
        </Text>
        <SliderTrack
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={onChange}
          onRelease={onRelease}
          disabled={disabled}
          style={compact ? styles.trackFull : styles.track}
        />
      </View>
      {ends && (
        <View
          style={[
            styles.ends,
            PLACED,
            compact ? styles.endsFull : styles.endsFixed,
          ]}
        >
          {ends.map(e => (
            <Text
              key={e}
              style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}
            >
              {e}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  full: { alignSelf: 'stretch' },
  control: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  value: { minWidth: 70, textAlign: END, fontWeight: '700' },
  track: { width: 120 },
  trackFull: { flex: 1 },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  endsFixed: { width: 120, alignSelf: 'flex-end' },
  endsFull: { marginStart: 82 },
});
