// Shared: raw values by field name (.telemetry-table).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import { END } from '@theme/sides';

export default function ValueTable({
  rows,
  tight = false,
}: {
  rows: [string, string][];
  tight?: boolean;
}) {
  const t = usePageColors();
  const fontSize = sizes.fs.label;
  return (
    <View style={styles.table}>
      {rows.map(([name, value], i) => (
        <View
          key={name}
          style={[
            styles.row,
            tight && styles.tight,
            i > 0 && [styles.line, { borderTopColor: t.hairline }],
          ]}
        >
          <Text style={[styles.name, { color: t.onSurfaceVariant, fontSize }]}>
            {name}
          </Text>
          <Text
            selectable
            style={[styles.value, { color: t.onSurface, fontSize }]}
          >
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The lines run wider than the card's text.
  table: { marginHorizontal: -8 },
  row: { flexDirection: 'row', paddingVertical: 10 },
  tight: { paddingVertical: 8 },
  line: { borderTopWidth: 1 },
  name: { flex: 1, minWidth: 0, fontWeight: '500' },
  value: {
    flex: 1,
    minWidth: 0,
    textAlign: END,
    fontFamily: 'monospace',
  },
});
