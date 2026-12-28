// Browser: the Remote dev view page's own buttons (.dev-button).
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useWebTokens } from '@theme/webTokens';

export default function DevButton({
  label,
  onPress,
  look,
  large = false,
  full = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  look?: 'primary' | 'danger';
  large?: boolean;
  /** As wide as its row. */
  full?: boolean;
  disabled?: boolean;
}) {
  const t = useWebTokens();
  const primary = look === 'primary';
  const danger = look === 'danger';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        large ? styles.large : styles.compact,
        {
          backgroundColor: primary ? t.primary : t.cssWell,
          borderColor: primary ? t.primary : danger ? t.bad : t.hairline,
        },
        full && styles.full,
        disabled && styles.off,
      ]}
    >
      <Text
        style={[
          styles.label,
          large ? styles.largeLabel : styles.compactLabel,
          { color: primary ? t.onPrimary : danger ? t.bad : t.onSurface },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  large: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  compact: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  full: { alignSelf: 'stretch' },
  off: { opacity: 0.45 },
  label: { fontWeight: '600', textAlign: 'center' },
  largeLabel: { fontSize: 16, lineHeight: 24 },
  compactLabel: { fontSize: 12, lineHeight: 18 },
});
