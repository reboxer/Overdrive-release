// Shared: a filled button (.btn .btn-primary / .btn-secondary / .btn-danger).
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

export default function WButton({
  label,
  onPress,
  danger = false,
  secondary = false,
  disabled = false,
  full = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  /** Tonal well button (.btn-secondary); with danger, red text on the well. */
  secondary?: boolean;
  disabled?: boolean;
  /** Stretches to the row (.surv-block-btn). */
  full?: boolean;
}) {
  const t = useWebTokens();
  const bg = secondary ? t.cssWell2 : danger ? t.badSoft : t.primary;
  const fg = danger ? t.bad : secondary ? t.onSurface : t.onPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.btn,
        {
          minHeight: sizes.button.height,
          backgroundColor: bg,
        },
        full && styles.full,
        disabled && styles.off,
      ]}
    >
      <Text style={[styles.label, { color: fg, fontSize: sizes.fs.label }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 999,
  },
  off: { opacity: 0.5 },
  full: { alignSelf: 'stretch' },
  label: { fontWeight: '600' },
});
