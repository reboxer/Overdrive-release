// Shared: the settings toggle (.toggle-switch). With a size, one of the smaller or bigger ones without a check mark.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import SwitchFace, { SWITCH_SIZES, type SwitchSize } from './SwitchFace';

export interface ToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label?: string;
  size?: SwitchSize;
}

export default function Toggle({
  value,
  onChange,
  disabled,
  label,
  size,
}: ToggleProps) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      aria-checked={value}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={size && 12}
      onPress={() => onChange(!value)}
      style={[
        styles.hit,
        { width: SWITCH_SIZES[size ?? 'm3'].width },
        !size && { height: sizes.button.height },
        disabled && (size ? styles.faded : styles.disabled),
      ]}
    >
      <SwitchFace
        value={value}
        on={t.primary}
        onThumb={t.onPrimary}
        well={t.wellStrong}
        outline={t.outline}
        size={size}
        check={!size}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { justifyContent: 'center' },
  disabled: { opacity: 0.38 },
  faded: { opacity: 0.5 },
});
