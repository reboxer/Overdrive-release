// Shared: a trip's figures as tiles (.detail-summary-grid).
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';

const GAP = 8;

export interface Stat {
  key: string;
  label: string;
  value: string;
  /** Smaller, after the value. */
  unit?: string;
  color?: 'primary' | 'warning' | 'online' | 'bad';
}

export default function StatGrid({
  stats,
  columns: fixed,
}: {
  stats: Stat[];
  /** As many as fit without it. */
  columns?: number;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const compact = useCompact();
  const [width, setWidth] = useState(0);
  // As many 132px tiles as fit (repeat(auto-fill, minmax(132px, 1fr))), two on a phone.
  const columns =
    fixed ?? Math.max(2, Math.floor((width + GAP) / (compact ? 180 : 140)));
  const tileWidth = Math.floor((width - GAP * (columns - 1)) / columns);
  return (
    <View
      style={styles.grid}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 &&
        stats.map(x => (
          <View
            key={x.key}
            style={[styles.tile, { width: tileWidth, backgroundColor: t.well }]}
          >
            <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
              {x.label}
            </Text>
            <Text
              style={[
                styles.value,
                {
                  color: x.color ? t[x.color] : t.onSurface,
                  fontSize: fs.title,
                },
              ]}
            >
              {x.value}
              {!!x.unit && (
                <Text
                  style={[
                    styles.unit,
                    {
                      color: t.onSurfaceVariant,
                      fontSize: compact ? 11 : fs.label,
                    },
                  ]}
                >
                  {` ${x.unit}`}
                </Text>
              )}
            </Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginTop: 14 },
  tile: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  value: { marginTop: 4, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { fontWeight: '600' },
});
