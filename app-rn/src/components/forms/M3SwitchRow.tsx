// Shared: an M3 switch with its label at the start (MaterialSwitch with text).
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import SwitchFace from './SwitchFace';

interface Props {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  /** The label in the larger body size. */
  large?: boolean;
}

export function M3Switch({ value }: { value: boolean }) {
  const t = useTheme();
  return (
    <SwitchFace
      value={value}
      on={t.primary}
      onThumb={t.onPrimary}
      well={t.surfaceContainerHighest}
      outline={t.outline}
    />
  );
}

export default function M3SwitchRow({
  label,
  value,
  onChange,
  disabled = false,
  large = false,
}: Props) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[styles.row, disabled && styles.off]}
    >
      <Text
        style={[
          large ? m3.bodyLarge : m3.bodyMedium,
          styles.label,
          { color: t.onSurface },
        ]}
      >
        {label}
      </Text>
      <M3Switch value={value} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  off: { opacity: 0.38 },
  label: { flex: 1, marginEnd: 16 },
});
