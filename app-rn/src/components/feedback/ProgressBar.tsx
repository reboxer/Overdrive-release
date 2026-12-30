// Shared: a bar filled up to a percentage.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Ramp from '@components/charts/Ramp';
import { clamp } from '@lib/values';
import { usePageColors } from '@theme/colors';

export default function ProgressBar({
  percent,
  from = 0,
  color,
  ramp,
  back,
  height = 8,
  style,
}: {
  percent: number;
  /** Where the filled part starts. */
  from?: number;
  color?: string;
  /** Colours the filled part runs through. */
  ramp?: string[];
  back?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = usePageColors();
  const start = clamp(from, 0, 100);
  return (
    <View
      style={[
        styles.bar,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: back ?? t.wellStrong,
        },
        style,
      ]}
    >
      <View
        style={{
          height,
          borderRadius: height / 2,
          marginStart: `${start}%`,
          width: `${clamp(percent || 0, 0, 100) - start}%`,
          backgroundColor: color ?? t.primary,
          overflow: 'hidden',
        }}
      >
        {ramp && <Ramp colors={ramp} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ bar: { overflow: 'hidden' } });
