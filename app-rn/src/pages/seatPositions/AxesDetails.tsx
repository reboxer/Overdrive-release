// Shared: a position's axis numbers behind "Show details": only needed to compare two positions.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Axes } from '@api/endpoints/positions';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { ICON } from './icons';
import { axisName, equipped } from './seatModel';

export default function AxesDetails({ axes }: { axes?: Axes }) {
  const t = useWebTokens();
  const [open, setOpen] = useState(false);
  const shown = equipped(axes);
  if (!axes || !shown.length) return null;
  const small = { fontSize: sizes.fs.caption };
  const line = (group: 'seat' | 'mirror') => {
    const items = shown.filter(a => a.group === group);
    if (!items.length) return null;
    return (
      <View key={group} style={styles.line}>
        <Text style={[styles.group, small, { color: t.outline }]}>
          {tr(
            group === 'seat' ? 'seatpos.group_seat' : 'seatpos.group_mirrors',
          )}
        </Text>
        {items.map(a => (
          <Text key={a.key} style={[small, { color: t.onSurfaceVariant }]}>
            {`${axisName(a.key)} `}
            <Text style={[styles.value, { color: t.onSurface }]}>
              {axes[a.key]}
            </Text>
          </Text>
        ))}
      </View>
    );
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        onPress={() => setOpen(!open)}
        style={[
          styles.toggle,
          { backgroundColor: t.cssWell, borderColor: t.outlineVariant },
        ]}
      >
        <View style={open ? styles.turned : undefined}>
          <LineIcon icon={ICON.chevron} size={14} color={t.onSurfaceVariant} />
        </View>
        <Text style={[styles.label, small, { color: t.onSurfaceVariant }]}>
          {tr(open ? 'seatpos.hide_details' : 'seatpos.show_details')}
        </Text>
      </Pressable>
      {open && (
        <View style={styles.lines}>
          {line('seat')}
          {line('mirror')}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 8,
    paddingVertical: 6,
    paddingStart: 8,
    paddingEnd: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  turned: { transform: [{ rotate: '180deg' }] },
  label: { fontWeight: '600' },
  lines: { marginTop: 8, gap: 6 },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 14,
    rowGap: 4,
  },
  group: {
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  value: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
