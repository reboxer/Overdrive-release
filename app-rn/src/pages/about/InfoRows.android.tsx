// Car: label / value rows inside a card (36% label, 64% value), with an optional hint under a value.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import type { InfoRow } from './infoRowTypes';

export default function InfoRows({ rows }: { rows: InfoRow[] }) {
  const t = useTheme();
  return (
    <View>
      {rows.map((r, i) => (
        <View
          key={r.label}
          style={[styles.row, { marginTop: i === 0 ? 14 : 12 }]}
        >
          <Text
            style={[m3.bodySmall, styles.label, { color: t.onSurfaceVariant }]}
          >
            {r.label}
          </Text>
          <View style={styles.value}>
            <View style={styles.line}>
              <Text
                accessibilityLabel={r.spoken}
                style={[m3.bodyMedium, styles.text, { color: t.onSurface }]}
              >
                {r.value}
              </Text>
              {r.action && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={r.action.spoken}
                  onPress={r.action.onPress}
                  android_ripple={{ color: t.surfaceContainerHighest }}
                  style={styles.action}
                >
                  <Text style={[m3.labelLarge, { color: t.primary }]}>
                    {r.action.label}
                  </Text>
                </Pressable>
              )}
            </View>
            {r.hint && (
              <Text
                style={[
                  m3.bodySmall,
                  styles.hint,
                  { color: t.onSurfaceVariant },
                ]}
              >
                {r.hint}
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  label: { flex: 36 },
  value: { flex: 64 },
  line: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  action: {
    minHeight: 48,
    minWidth: 48,
    marginStart: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { marginTop: 2 },
});
