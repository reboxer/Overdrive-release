// Shared: the "Charging now" tile above the list.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import AutoGrid from '@components/cards/AutoGrid';
import { usePageColors } from '@theme/colors';
import ProgressBar from '@components/feedback/ProgressBar';
import type { liveTile } from './chargingFormat';
import type { ChargingLayout } from './chargingLayoutTypes';
import { useTile } from '@theme/surface';
import { ZapIcon } from '@components/icons/lucide';

const CAR = sizes.button.height > 48;

export default function LiveTile({
  tile,
  layout: L,
}: {
  tile: NonNullable<ReturnType<typeof liveTile>>;
  layout: ChargingLayout;
}) {
  const t = usePageColors();
  const face = useTile();
  const fs = sizes.fs;
  const ink = tile.dc ? t.tertiary : t.primary;
  const { size, radius, glyph } = L.heroIcon;
  const small = size < 60;
  return (
    <View style={[styles.tile, { ...face, padding: small ? 16 : 20 }]}>
      <View style={[styles.head, { gap: small ? 14 : 18 }]}>
        <View
          style={[
            styles.icon,
            {
              width: size,
              height: size,
              borderRadius: radius,
              backgroundColor: tile.dc ? t.tertiarySoft : t.primarySoft,
            },
          ]}
        >
          <LineIcon icon={ZapIcon} size={glyph} color={ink} />
        </View>
        <View style={styles.text}>
          <Text
            style={[
              styles.kicker,
              { color: t.onSurfaceVariant, fontSize: fs.label },
            ]}
          >
            {tile.kicker}
          </Text>
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              {
                color: t.onSurface,
                fontSize: fs.headline,
                lineHeight: fs.headline * 1.2,
              },
            ]}
          >
            {tile.title}
          </Text>
          <ProgressBar percent={tile.percent} color={ink} style={styles.bar} />
        </View>
      </View>
      {tile.stats.length > 0 && (
        <View style={styles.stats}>
          <AutoGrid min={small ? 96 : 140}>
            {tile.stats.map(([key, value]) => (
              <View
                key={key}
                style={[styles.stat, { backgroundColor: t.well }]}
              >
                <Text
                  style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}
                >
                  {tr(key)}
                </Text>
                <Text
                  style={[
                    styles.value,
                    { color: t.onSurface, fontSize: CAR ? fs.title : fs.body },
                  ]}
                >
                  {value}
                </Text>
              </View>
            ))}
          </AutoGrid>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 20 },
  head: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  kicker: { marginBottom: 2, fontWeight: '500' },
  title: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  bar: {
    width: '100%',
    maxWidth: 420,
    marginTop: 12,
  },
  stats: { marginTop: 18 },
  stat: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  value: { marginTop: 2, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
