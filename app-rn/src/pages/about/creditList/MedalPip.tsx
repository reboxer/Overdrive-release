// Shared: the small medal mark beside a tier name. Shape carries the top tiers, not only colour:
// diamond is a rotated square, platinum a hollow ring, the Hall of Fame a star.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import type { Medal } from './medals';

export default function MedalPip({
  medal,
  color,
  size = 11,
}: {
  medal: Medal;
  color: string;
  size?: number;
}) {
  if (medal === 'halloffame') {
    const s = size * 1.25;
    return (
      <Svg width={s} height={s} viewBox="0 0 100 100">
        <Polygon
          points="50,2.5 64.05,35.65 100,38.7 72.7,62.35 80.9,97.5 50,78.85 19.1,97.5 27.3,62.35 0,38.7 35.95,35.65"
          fill={color}
        />
      </Svg>
    );
  }
  if (medal === 'diamond') {
    return (
      <View
        style={[
          styles.diamond,
          {
            width: size,
            height: size,
            borderRadius: size * 0.18,
            backgroundColor: color,
          },
        ]}
      />
    );
  }
  if (medal === 'platinum') {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: size * 0.28,
          borderColor: color,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
      }}
    />
  );
}

const styles = StyleSheet.create({
  diamond: { transform: [{ rotate: '45deg' }, { scale: 0.86 }] },
});
