// Shared: the Period Summary tiles above the list (its title is for screen readers only).
import { usePagePad } from '@components/layout/layout';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import type { SummaryTile } from '@lib/tripFormat';
import type { TripLayout } from '../tripLayoutTypes';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';

const GAP = 10;

interface Props {
  tiles: SummaryTile[];
  layout: TripLayout;
  /** Read aloud for the tiles together. */
  label?: string;
  head?: React.ReactNode;
  foot?: React.ReactNode;
}

export default function PeriodSummary({
  tiles,
  layout: L,
  label = tr('trip.period_summary'),
  head,
  foot,
}: Props) {
  const padH = usePagePad();
  const t = usePageColors();
  const face = useTile();
  const [width, setWidth] = useState(0);
  // CSS grid auto-fit with minmax(100px, 1fr): as many 100px tiles as fit, stretched.
  // One row until measured: a tall first draw would push the trips off the screen.
  const fit = width
    ? Math.max(1, Math.floor((width + GAP) / (100 + GAP)))
    : tiles.length;
  const cols = L.summaryCols || Math.max(1, Math.min(tiles.length, fit));
  const rows: (SummaryTile | null)[][] = [];
  for (let i = 0; i < tiles.length; i += cols) {
    const row: (SummaryTile | null)[] = tiles.slice(i, i + cols);
    while (row.length < cols) row.push(null);
    rows.push(row);
  }
  return (
    <View
      accessibilityLabel={label}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[styles.card, { marginHorizontal: padH }]}
    >
      {head}
      {rows.map((row, r) => (
        <View key={r} style={[styles.row, r > 0 && styles.rowGap]}>
          {row.map((tile, c) =>
            tile ? (
              <View
                key={tile.key}
                style={[
                  styles.tile,
                  {
                    ...face,
                    paddingVertical: L.summaryPad.v,
                    paddingHorizontal: L.summaryPad.h,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.label,
                    { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
                  ]}
                >
                  {tile.label}
                </Text>
                <Text
                  style={[
                    styles.value,
                    {
                      color: t.onSurface,
                      fontSize: L.summaryValueFs,
                      lineHeight: Math.ceil(L.summaryValueFs * 1.2),
                    },
                  ]}
                >
                  {tile.value}
                </Text>
              </View>
            ) : (
              <View key={`empty-${c}`} style={styles.spacer} />
            ),
          )}
        </View>
      ))}
      {foot}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 24 },
  row: { flexDirection: 'row', columnGap: GAP },
  rowGap: { marginTop: GAP },
  tile: { flex: 1, flexBasis: 0, minWidth: 0, borderRadius: 14 },
  spacer: { flex: 1, flexBasis: 0 },
  label: { fontWeight: '500', lineHeight: 16 },
  value: { paddingTop: 6, fontWeight: '700' },
});
