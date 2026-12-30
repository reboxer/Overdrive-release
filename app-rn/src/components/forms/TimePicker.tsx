// Shared: a time of day as an hour and a minute select, and a second one where that matters.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { two } from '@lib/values';
import SelectField from './SelectField';
import { usePageColors } from '@theme/colors';

const choices = (count: number, step = 1) =>
  Array.from({ length: count }, (_, i) => ({
    value: i * step,
    label: two(i * step),
  }));
const HOURS = choices(24);
const QUARTERS = choices(4, 15);
const MINUTES = choices(60);

export default function TimePicker({
  hour,
  min,
  sec,
  onChange,
  everyMinute = false,
  disabled,
  label,
  invalid,
}: {
  /** With min, -1 while there is no time yet. */
  hour: number;
  min: number;
  sec?: number;
  onChange: (h: number, m: number, s: number) => void;
  /** Any minute, not just the quarters. */
  everyMinute?: boolean;
  disabled?: boolean;
  label: string;
  /** Outlined in red. */
  invalid?: boolean;
}) {
  const t = usePageColors();
  const select = (
    options: typeof HOURS,
    value: number,
    pick: (value: number) => void,
  ) => (
    <SelectField
      width={84}
      label={label}
      options={options}
      value={value}
      disabled={disabled}
      placeholder="--"
      invalid={invalid}
      onChange={pick}
    />
  );
  const colon = (
    <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.body }}>
      :
    </Text>
  );
  const [h, m, s] = [hour, min, sec ?? 0].map(n => Math.max(0, n));
  return (
    <View style={styles.time}>
      {select(HOURS, hour, v => onChange(v, m, s))}
      {colon}
      {select(everyMinute ? MINUTES : QUARTERS, min, v => onChange(h, v, s))}
      {sec !== undefined && (
        <>
          {colon}
          {select(MINUTES, sec, v => onChange(h, m, v))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
