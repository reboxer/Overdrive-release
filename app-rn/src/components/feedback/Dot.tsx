// Shared: a small round mark of a state; `motion` makes it beat.
import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { CSSStyle } from 'react-native-reanimated';
import Loop from '@components/motion/Loop';

export default function Dot({
  color,
  size = 8,
  motion,
  style,
}: {
  color: string;
  size?: number;
  motion?: CSSStyle<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Loop
      motion={motion}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}
