// Shared: a position's axis numbers behind "Show details": only needed to compare two positions.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Axes } from '@api/endpoints/positions';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { axisName, equipped } from './seatModel';
import { ChevronDownIcon } from '@components/icons/lucide';

export default function AxesDetails({ axes }: { axes?: Axes }) {
  const t = usePageColors();
  const [open, setOpen] = useState(false);
  const shown = equipped(axes);
  if (!axes || !shown.length) return null;
  const small = { fontSize: 12 };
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
          { backgroundColor: t.well, borderColor: t.outlineVariant },
        ]}
      >
        <View style={open ? styles.turned : undefined}>
          <LineIcon
            icon={ChevronDownIcon}
            size={14}
            color={t.onSurfaceVariant}
          />
        </View>
        <Text style={[styles.label, { color: t.onSurfaceVariant }]}>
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
    paddingVertical: 4,
    paddingStart: 7,
    paddingEnd: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  turned: { transform: [{ rotate: '180deg' }] },
  label: { fontSize: 11, fontWeight: '600' },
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
