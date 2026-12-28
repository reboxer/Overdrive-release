// Shared: raw values by field name (.telemetry-table).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import { END } from '@theme/sides';

export default function ValueTable({ rows }: { rows: [string, string][] }) {
  const t = useWebTokens();
  const fontSize = sizes.fs.label;
  return (
    <>
      {rows.map(([name, value], i) => (
        <View
          key={name}
          style={[
            styles.row,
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
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingVertical: 10 },
  line: { borderTopWidth: 1 },
  name: { flex: 1, minWidth: 0, fontFamily: 'monospace' },
  value: {
    flex: 1,
    minWidth: 0,
    textAlign: END,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
