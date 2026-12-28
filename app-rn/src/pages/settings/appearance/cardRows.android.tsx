// Car: the rows the cards of Settings > Appearance share.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { M3Switch } from '@components/forms/M3SwitchRow';
import { paneStyles as ps } from '@components/layout/paneStyles';

/** A card row: title, one or more meta lines, a switch; the whole row toggles. */
export function SwitchCardRow({
  title,
  meta,
  value,
  disabled = false,
  onChange,
}: {
  title: string;
  meta: string[];
  value: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={styles.switchRow}
    >
      <View style={styles.switchCopy}>
        <Text style={[ps.rowTitle, { color: t.onSurface }]}>{title}</Text>
        {meta.map(line => (
          <Text
            key={line}
            style={[ps.rowMeta, styles.meta, { color: t.onSurfaceVariant }]}
          >
            {line}
          </Text>
        ))}
      </View>
      <View style={disabled && styles.disabled}>
        <M3Switch value={value} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingVertical: 8,
  },
  switchCopy: { flex: 1, marginEnd: 14 },
  meta: { marginTop: 1 },
  disabled: { opacity: 0.38 },
});
