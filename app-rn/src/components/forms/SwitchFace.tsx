// Shared: how a switch looks; what presses it is up to the row or button around it.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import LineIcon from '@components/icons/LineIcon';
import { CheckIcon } from '@components/icons/lucide';

export const SWITCH_SIZES = {
  m3: {
    width: 52,
    height: 32,
    border: 2,
    on: 24,
    off: 16,
    onGap: 2,
    offGap: 6,
  },
  big: {
    width: 58,
    height: 34,
    border: 1,
    on: 26,
    off: 26,
    onGap: 3,
    offGap: 3,
  },
  normal: {
    width: 46,
    height: 28,
    border: 1,
    on: 20,
    off: 20,
    onGap: 3,
    offGap: 3,
  },
  small: {
    width: 38,
    height: 24,
    border: 1,
    on: 16,
    off: 16,
    onGap: 3,
    offGap: 3,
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
  const thumb = value ? s.on : s.off;
  return (
    <View
      style={[
        styles.track,
        {
          width: s.width,
          height: s.height,
          borderRadius: s.height / 2,
          borderWidth: s.border,
          backgroundColor: value ? on : well,
          borderColor: value ? on : outline,
          alignItems: value ? 'flex-end' : 'flex-start',
        },
      ]}
    >
      <View
        style={[
          styles.thumb,
          {
            width: thumb,
            height: thumb,
            borderRadius: thumb / 2,
            marginHorizontal: value ? s.onGap : s.offGap,
            backgroundColor: value ? onThumb : outline,
          },
        ]}
      >
        {value && check && (
          <LineIcon icon={CheckIcon} size={14} strokeWidth={3} color={on} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { justifyContent: 'center' },
  thumb: { alignItems: 'center', justifyContent: 'center' },
});
