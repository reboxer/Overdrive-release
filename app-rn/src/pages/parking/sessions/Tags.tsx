// Shared: the small pills of the parking page: LIVE, and a status tag.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { useWebTokens } from '@theme/webTokens';
import { useParkingLayout } from '../parkingLayout';
import Loop from '@components/motion/Loop';
import { LIVE_DOT } from '@components/motion/motion';

export function LiveTag() {
  const t = useWebTokens();
  const L = useParkingLayout();
  return (
    <View
      style={[
        styles.live,
        { minHeight: L.chipHeight, backgroundColor: t.primarySoft },
      ]}
    >
      <Loop
        motion={LIVE_DOT}
        style={[styles.dot, { backgroundColor: t.primary }]}
      />
      <Text style={[styles.text, { color: t.primary, fontSize: L.smallFs }]}>
        {tr('parking.live_tag')}
      </Text>
    </View>
  );
}

export type Tone = 'good' | 'warn' | 'bad';

export function Tag({
  text,
  tone,
  onWell = false,
}: {
  text: string;
  tone?: Tone;
  /** On a well the green text would be too faint. */
  onWell?: boolean;
}) {
  const t = useWebTokens();
  const L = useParkingLayout();
  const look = !tone
    ? { backgroundColor: t.cssWell2, color: t.onSurfaceVariant }
    : tone === 'good'
    ? {
        backgroundColor: t.primarySoft,
        color: onWell ? t.onSurface : t.primary,
      }
    : tone === 'warn'
    ? { backgroundColor: t.warningSoft, color: t.onSurface }
    : { backgroundColor: t.badSoft, color: t.bad };
  return (
    <Text style={[styles.tag, look, { fontSize: L.smallFs }]}>
      {text.toUpperCase()}
    </Text>
  );
}

const styles = StyleSheet.create({
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontWeight: '700', letterSpacing: 0.5 },
  tag: {
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 11,
    overflow: 'hidden',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
