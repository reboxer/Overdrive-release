// Browser: a card of label / value rows (about.html .vehicle-info-card); one column at 520px and under.
import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { InfoRow } from './infoRowTypes';
import { END } from '@theme/sides';
import { usePageColors } from '@theme/colors';

const MONO = 'ui-monospace, "SF Mono", "Roboto Mono", monospace';

export default function InfoRows({ rows }: { rows: InfoRow[] }) {
  const t = usePageColors();
  const narrow = useWindowDimensions().width <= 520;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.well, borderColor: t.hairline },
      ]}
    >
      {rows.map((r, i) => (
        <View
          key={r.label}
          style={[
            narrow ? styles.stack : styles.row,
            i < rows.length - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: t.hairline,
            },
          ]}
        >
          <Text
            style={[
              styles.label,
              !narrow && styles.labelWide,
              { color: t.onSurfaceVariant },
            ]}
          >
            {r.label}
          </Text>
          <Text
            style={[
              styles.value,
              !narrow && styles.valueWide,
              { color: t.onSurface },
            ]}
          >
            {r.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 18,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  stack: { gap: 4, paddingVertical: 13, paddingHorizontal: 16 },
  label: { fontSize: 13, fontWeight: '500' },
  // grid-template-columns: minmax(120px, 0.75fr) minmax(0, 1.25fr)
  labelWide: { flex: 0.75, minWidth: 120 },
  value: { fontSize: 13, fontFamily: MONO },
  valueWide: { flex: 1.25, minWidth: 0, textAlign: END },
});
