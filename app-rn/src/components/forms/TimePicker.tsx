// Shared: a time of day as an hour and a minute select.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { two } from '@lib/values';
import SelectField from './SelectField';
import { useWebTokens } from '@theme/webTokens';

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
  onChange,
  everyMinute = false,
  disabled,
  label,
  invalid,
}: {
  /** With min, -1 while there is no time yet. */
  hour: number;
  min: number;
  onChange: (h: number, m: number) => void;
  /** Any minute, not just the quarters. */
  everyMinute?: boolean;
  disabled?: boolean;
  label: string;
  /** Outlined in red. */
  invalid?: boolean;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.time}>
      <SelectField
        width={84}
        label={label}
        options={HOURS}
        value={hour}
        disabled={disabled}
        placeholder="--"
        invalid={invalid}
        onChange={h => onChange(h, Math.max(0, min))}
      />
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.body }}>
        :
      </Text>
      <SelectField
        width={84}
        label={label}
        options={everyMinute ? MINUTES : QUARTERS}
        value={min}
        disabled={disabled}
        placeholder="--"
        invalid={invalid}
        onChange={m => onChange(Math.max(0, hour), m)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  time: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
