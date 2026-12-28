// Car: a date field (input type="date") that opens our calendar; dates are yyyy-MM-dd.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { dayFromIso, isoDay } from '@lib/day';
import { dayStart, pickDay } from '@components/calendar/pickDay';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import type { DateFieldProps } from './dateFieldTypes';

export default function DateField({
  value,
  min,
  label,
  disabled,
  onChange,
}: DateFieldProps) {
  const t = useWebTokens();
  const compact = useCompact();
  const pick = async () => {
    const first = dayFromIso(min ?? '') ?? undefined;
    const day = dayFromIso(value) ?? first ?? dayStart(Date.now());
    const picked = await pickDay(day, day, day, undefined, first);
    if (picked !== null) onChange(isoDay(picked));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={pick}
      style={[
        styles.field,
        {
          minHeight: sizes.button.height,
          backgroundColor: t.cssWell,
          borderColor: t.outlineVariant,
        },
        compact ? styles.full : styles.fixed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={{ color: t.onSurface, fontSize: sizes.fs.body }}>
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 8,
  },
  fixed: { width: 280 },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: 0.5 },
});
