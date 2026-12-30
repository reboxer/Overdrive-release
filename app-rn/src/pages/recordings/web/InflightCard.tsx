// Browser: a linked clip the car is still recording; its card takes the place in a few seconds.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import Dot from '@components/feedback/Dot';
import Pill from '@components/feedback/Pill';
import { RECORDING_DOT } from '@components/motion/motion';
import { useTile } from '@theme/surface';
import { usePageColors } from '@theme/colors';
import ClipPicture from '../ClipPicture';

export default function InflightCard({
  file,
  width,
}: {
  file: string;
  width: number;
}) {
  const t = usePageColors();
  const tile = useTile();
  return (
    <View
      style={[
        styles.card,
        tile,
        { width, borderColor: t.primary, backgroundColor: t.primarySoft },
      ]}
    >
      <View style={[styles.picture, { backgroundColor: t.wellStrong }]}>
        <ClipPicture
          clip={{ thumbnailUrl: `/thumb/${encodeURIComponent(file)}` }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.badge, { backgroundColor: t.primary }]}>
          <Dot color={t.onPrimary} size={6} motion={RECORDING_DOT} />
          <Text style={[styles.badgeText, { color: t.onPrimary }]}>
            {tr('events.recording_badge')}
          </Text>
        </View>
      </View>
      <View style={styles.info}>
        <View style={styles.line}>
          <Pill
            text={tr('events.live_badge')}
            ink={t.primary}
            back={t.primarySoft}
          />
          <Text numberOfLines={1} style={[styles.name, { color: t.onSurface }]}>
            {file}
          </Text>
        </View>
        <Text style={[styles.soon, { color: t.onSurfaceVariant }]}>
          {tr('events.available_in_seconds')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    borderWidth: 2,
    borderRadius: 20,
    overflow: 'hidden',
  },
  picture: { width: '100%', aspectRatio: 16 / 9 },
  badge: {
    position: 'absolute',
    end: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 12,
  },
  badgeText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  info: { padding: 14, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  soon: { fontSize: 13 },
});
