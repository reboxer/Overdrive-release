// Shared: the period's five totals above the list.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import type { totalsText } from '../chargingFormat';
import type { ChargingLayout } from '../chargingLayoutTypes';
import { useTile } from '@theme/surface';
import { ChainLinkIcon, SocketIcon } from '@components/icons/lineIcons';
import { MapPinIcon, WalletIcon, ZapIcon } from '@components/icons/lucide';

type Texts = ReturnType<typeof totalsText>;

const TILES: {
  value: keyof Texts;
  icon: LineArt;
  key: string;
  desc: string;
}[] = [
  {
    value: 'sessions',
    icon: ChainLinkIcon,
    key: 'summary_sessions',
    desc: 'summary_sessions_desc',
  },
  {
    value: 'energy',
    icon: ZapIcon,
    key: 'summary_energy',
    desc: 'summary_energy_desc',
  },
  {
    value: 'cost',
    icon: WalletIcon,
    key: 'summary_cost',
    desc: 'summary_cost_desc',
  },
  {
    value: 'kinds',
    icon: SocketIcon,
    key: 'summary_dc_ac',
    desc: 'summary_dc_ac_desc',
  },
  {
    value: 'range',
    icon: MapPinIcon,
    key: 'summary_range_gained',
    desc: 'summary_range_desc',
  },
];

export default function SummaryTiles({
  texts,
  layout: L,
}: {
  /** Null while the totals load. */
  texts: Texts | null;
  layout: ChargingLayout;
}) {
  const t = usePageColors();
  const tile = useTile();
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.caption };
  // A shorter last row fills the width.
  const rows: (typeof TILES)[] = [];
  for (let i = 0; i < TILES.length; i += L.summaryCols)
    rows.push(TILES.slice(i, i + L.summaryCols));
  return (
    <View style={styles.grid}>
      {rows.map(row => (
        <View key={row[0].key} style={styles.row}>
          {row.map(x => (
            <View
              key={x.key}
              style={[
                styles.tile,
                {
                  ...tile,
                  paddingVertical: L.summaryPad.v,
                  paddingHorizontal: L.summaryPad.h,
                },
              ]}
            >
              <View style={styles.head}>
                <LineIcon icon={x.icon} size={16} color={t.onSurfaceVariant} />
                <Text style={[small, styles.label]}>
                  {tr(`charge.${x.key}`)}
                </Text>
              </View>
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
                {texts?.[x.value] ?? '--'}
              </Text>
              <Text style={[small, styles.desc]}>{tr(`charge.${x.desc}`)}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, flexBasis: 0, minWidth: 0, borderRadius: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { flex: 1, fontWeight: '500' },
  value: { marginTop: 6, fontWeight: '700', fontVariant: ['tabular-nums'] },
  desc: { marginTop: 4 },
});
