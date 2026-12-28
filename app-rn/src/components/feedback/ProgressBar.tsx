// Shared: a bar filled up to a percentage.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { clamp } from '@lib/values';
import { useWebTokens } from '@theme/webTokens';

export default function ProgressBar({
  percent,
  from = 0,
  color,
  back,
  height = 8,
  style,
}: {
  percent: number;
  /** Where the filled part starts. */
  from?: number;
  color?: string;
  back?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useWebTokens();
  const start = clamp(from, 0, 100);
  return (
    <View
      style={[
        styles.bar,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: back ?? t.cssWell2,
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
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ bar: { overflow: 'hidden' } });
