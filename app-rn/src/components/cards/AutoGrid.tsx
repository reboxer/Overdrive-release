// Shared: equal columns, as many as fit (CSS grid auto-fit with minmax(min, 1fr)).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

export default function AutoGrid({
  min = 0,
  columns,
  gap = 8,
  fill = false,
  most = Infinity,
  children,
}: {
  /** Narrowest column. */
  min?: number;
  /** Always this many; what the last row lacks stays empty. */
  columns?: number;
  gap?: number;
  /** Room for more stays empty (auto-fill), instead of the few growing. */
  fill?: boolean;
  /** No more columns than this. */
  most?: number;
  children: React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const items = React.Children.toArray(children);
  // One row until measured, so the first draw isn't a tall column.
  const fit = width ? Math.floor((width + gap) / (min + gap)) : items.length;
  const cols =
    columns ?? Math.max(1, fill ? fit : Math.min(items.length, fit, most));
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += cols)
    rows.push(items.slice(i, i + cols));
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={[styles.row, { gap }]}>
          {Array.from({ length: cols }, (_, c) => (
            <View key={c} style={styles.cell}>
              {row[c]}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
});
