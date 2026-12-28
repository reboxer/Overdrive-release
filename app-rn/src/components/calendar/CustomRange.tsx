// Shared: the From and To days of a custom period, with Apply.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useNarrow } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import LineIcon from '@components/icons/LineIcon';
import { type Period } from './period';
import { dayStart, pickDay, type DayMarks } from './pickDay';
import { CalendarDaysIcon } from '@components/icons/lucide';

const dayText = (ms: number) =>
  new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));

export default function CustomRange({
  window,
  onApply,
  marks,
}: {
  window: Period;
  onApply: (window: Period) => void;
  marks?: DayMarks;
}) {
  const t = useWebTokens();
  const narrow = useNarrow();
  // The last 30 days until a range was applied.
  const [range, setRange] = useState(() =>
    'from' in window
      ? { from: window.from, to: dayStart(window.to ?? Date.now()) }
      : { from: dayStart(Date.now(), -30), to: dayStart(Date.now()) },
  );
  const pick = async (end: 'from' | 'to') => {
    const day = await pickDay(range[end], range.from, range.to, marks);
    if (day === null) return;
    // A From after To (or the other way round) pulls the other end along.
    setRange(r =>
      end === 'from'
        ? { from: day, to: Math.max(day, r.to) }
        : { from: Math.min(day, r.from), to: day },
    );
  };
  const field = (end: 'from' | 'to', label: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => pick(end)}
      style={[
        styles.field,
        {
          minHeight: sizes.button.height > 48 ? 56 : 44,
          backgroundColor: t.cssWell,
        },
      ]}
    >
      <LineIcon icon={CalendarDaysIcon} size={18} color={t.primary} />
      <Text
        numberOfLines={1}
        style={[styles.text, { color: t.onSurface, fontSize: sizes.fs.label }]}
      >
        {tr('trip.label_value', { label, value: dayText(range[end]) })}
      </Text>
    </Pressable>
  );
  return (
    <View
      style={[
        styles.row,
        { paddingHorizontal: sizes.pagePadH },
        narrow && styles.column,
      ]}
    >
      <View style={[styles.dates, !narrow && styles.datesWide]}>
        {field('from', tr('trip.daterange.from'))}
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.body }}>
          →
        </Text>
        {field('to', tr('trip.daterange.to'))}
      </View>
      <WButton
        full={narrow}
        label={tr('common.apply')}
        onPress={() =>
          onApply({ from: range.from, to: dayStart(range.to, 1) - 1 })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  column: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  dates: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  datesWide: { flexGrow: 0, flexShrink: 1, flexBasis: 520 },
  field: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  text: { flex: 1, fontWeight: '500' },
});
