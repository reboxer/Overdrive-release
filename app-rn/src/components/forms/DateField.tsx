// Shared: a date (input type="date") that opens our calendar; dates are yyyy-MM-dd.
import LineIcon from '@components/icons/LineIcon';
import { ChevronDownIcon } from '@components/icons/lucide';
import { dateFormat } from '@i18n/formats';
import React from 'react';
import { Pressable, StyleSheet, Text, Platform } from 'react-native';
import { dayFromIso, isoDay } from '@lib/day';
import type { DayLimits } from '@components/calendar/MonthGrid';
import { dayStart, pickDay } from '@components/calendar/pickDay';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';

const WEB = Platform.OS === 'web';

/** "12/30/2026", as this language writes it. */
function numericDay(iso: string) {
  const day = dayFromIso(iso);
  return day === null
    ? ''
    : dateFormat({
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(day);
}

export default function DateField({
  value,
  min,
  max,
  dot,
  label,
  disabled,
  stretch = false,
  onChange,
}: {
  value: string;
  /** The first and the last date allowed; none of them means every one is. */
  min?: string;
  max?: string;
  dot?: DayLimits['dot'];
  label: string;
  disabled?: boolean;
  /** Fills the column. */
  stretch?: boolean;
  onChange: (value: string) => void;
}) {
  const t = usePageColors();
  const compact = useCompact();
  const pick = async () => {
    const first = dayFromIso(min ?? '') ?? 0;
    const day = dayFromIso(value) ?? (first || dayStart(Date.now()));
    const picked = await pickDay(day, {
      days: { min: first, max: dayFromIso(max ?? '') ?? Infinity, dot },
    });
    if (picked !== null) onChange(isoDay(picked));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${numericDay(value)}`}
      disabled={disabled}
      onPress={pick}
      style={[
        styles.field,
        {
          minHeight: sizes.button.height,
          backgroundColor: t.well,
          borderColor: t.outlineVariant,
        },
        compact || stretch ? styles.full : { width: WEB ? 280 : 200 },
        disabled && styles.disabled,
      ]}
    >
      <Text style={{ color: t.onSurface, fontSize: sizes.fs.body }}>
        {numericDay(value)}
      </Text>
      <LineIcon icon={ChevronDownIcon} size={16} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 14,
  },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: 0.5 },
});
