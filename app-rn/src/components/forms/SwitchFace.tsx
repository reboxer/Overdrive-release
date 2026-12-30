// Shared: how a switch looks; what presses it is up to the row or button around it.
import React from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import LineIcon from '@components/icons/LineIcon';
import { CheckIcon } from '@components/icons/lucide';
import { SWITCH } from '@components/motion/motion';
import { isRtl } from '@theme/sides';

/** `on` and `off` are the thumb's sizes; it grows around its middle. */
export const SWITCH_SIZES = {
  m3: {
    width: 52,
    height: 32,
    border: 2,
    on: 24,
    off: 16,
    onGap: 2,
  },
  big: {
    width: 58,
    height: 34,
    border: 1,
    on: 26,
    off: 26,
    onGap: 3,
  },
  normal: {
    width: 46,
    height: 28,
    border: 1,
    on: 20,
    off: 20,
    onGap: 3,
  },
  small: {
    width: 38,
    height: 24,
    border: 1,
    on: 16,
    off: 16,
    onGap: 3,
  },
};
export type SwitchSize = keyof typeof SWITCH_SIZES;

export default function SwitchFace({
  value,
  on,
  onThumb,
  well,
  outline,
  size = 'm3',
  check = false,
}: {
  value: boolean;
  /** Its colours: switched on, the thumb then, and switched off. */
  on: string;
  onThumb: string;
  well: string;
  outline: string;
  size?: SwitchSize;
  /** A check mark in the thumb. */
  check?: boolean;
}) {
  const s = SWITCH_SIZES[size];
  const way = s.width - 2 * (s.border + s.onGap) - s.on;
  return (
    <Animated.View
      style={[
        styles.track,
        SWITCH,
        {
          width: s.width,
          height: s.height,
          borderRadius: s.height / 2,
          borderWidth: s.border,
          backgroundColor: value ? on : well,
          borderColor: value ? on : outline,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.thumb,
          SWITCH,
          {
            width: s.on,
            height: s.on,
            borderRadius: s.on / 2,
            marginHorizontal: s.onGap,
            backgroundColor: value ? onThumb : outline,
            transform: [
              { translateX: value ? (isRtl() ? -way : way) : 0 },
              { scale: value ? 1 : s.off / s.on },
            ],
          },
        ]}
      >
        {value && check && (
          <LineIcon icon={CheckIcon} size={14} strokeWidth={3} color={on} />
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: { justifyContent: 'center', alignItems: 'flex-start' },
  thumb: { alignItems: 'center', justifyContent: 'center' },
});
