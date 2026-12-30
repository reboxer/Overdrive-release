// Shared: the switch between periods and the Custom button, pinned while the list scrolls.
import { usePagePad } from '@components/layout/layout';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import PillTabs from '@components/buttons/PillTabs';
import LineIcon from '@components/icons/LineIcon';
import { type FilterLayout } from './period';
import { tr } from '@i18n/useT';
import { CalendarDaysIcon } from '@components/icons/lucide';
import { usePageColors } from '@theme/colors';

interface Props {
  periods: { value: number; label: string }[];
  /** The chosen one; null while a custom range is open or shown. */
  days: number | null;
  onDays: (days: number) => void;
  onCustom: () => void;
  layout: FilterLayout;
  /** More controls in the same row. */
  children?: React.ReactNode;
}

export default function PeriodFilters({
  periods,
  days,
  onDays,
  onCustom,
  layout: L,
  children,
}: Props) {
  const padH = usePagePad();
  const t = usePageColors();
  const custom = days === null;
  return (
    <View
      style={[styles.bar, { backgroundColor: t.body, paddingHorizontal: padH }]}
    >
      <PillTabs
        options={periods}
        value={days}
        onChange={onDays}
        {...L.filter}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: custom }}
        onPress={onCustom}
        style={[
          styles.tab,
          {
            minHeight: L.custom.height,
            paddingStart: L.custom.padStart,
            paddingEnd: L.custom.padEnd,
            backgroundColor: custom ? t.secondaryContainer : t.well,
          },
        ]}
      >
        <View style={styles.customIcon}>
          <LineIcon
            icon={CalendarDaysIcon}
            size={18}
            color={custom ? t.onSecondaryContainer : t.primary}
          />
        </View>
        <Text
          style={[
            styles.label,
            {
              fontSize: L.filter.font,
              lineHeight: Math.ceil(L.filter.font * 1.3),
              color: custom ? t.onSecondaryContainer : t.onSurface,
            },
          ]}
        >
          {tr('trip.filter.custom')}
        </Text>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    paddingBottom: 8,
    marginBottom: 4,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  customIcon: { marginEnd: 8 },
  label: { fontWeight: '600' },
});
