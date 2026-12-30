// Shared: big choice buttons of the new interface (.rec-when-list): under a question over the card's width, or beside
// a row's name.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';

interface BigChoice<V> {
  value: V;
  label: string;
  disabled?: boolean;
}

interface Props<V> {
  options: BigChoice<V>[];
  value: V | null;
  onChange: (value: V) => void;
  disabled?: boolean;
}

function Buttons<V extends string | number>({
  options,
  value,
  onChange,
  disabled,
  label,
  stack,
  height,
}: Props<V> & { label: string; stack: boolean; height: number }) {
  const t = usePageColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={stack ? styles.stack : styles.line}
    >
      {options.map(o => {
        const on = o.value === value;
        const off = disabled || o.disabled;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: off }}
            disabled={off}
            onPress={() => !on && onChange(o.value)}
            style={[
              styles.button,
              stack ? styles.wide : styles.even,
              {
                minHeight: height,
                borderColor: on ? t.primary : 'transparent',
                backgroundColor: on ? t.primarySoft : t.well,
              },
              off && !on && styles.off,
            ]}
          >
            <Text
              style={[
                styles.label,
                !stack && styles.middle,
                {
                  color: t.onSurface,
                  fontSize: sizes.fs.body,
                  lineHeight: sizes.fs.body * 1.3,
                },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A question over its answers (.rec-when). */
export function BigQuestion<V extends string | number>({
  title,
  ...rest
}: Props<V> & { title: string }) {
  const t = usePageColors();
  const phone = useCompact();
  return (
    <View style={styles.question}>
      <Text
        style={[styles.title, { color: t.onSurface, fontSize: sizes.fs.body }]}
      >
        {title}
      </Text>
      <Buttons {...rest} label={title} stack={phone} height={phone ? 56 : 58} />
    </View>
  );
}

/** A row with its answers at the end; under it on a phone. */
export function BigChoiceRow<V extends string | number>({
  icon,
  name,
  note,
  first = false,
  ...rest
}: Props<V> & { icon: LineArt; name: string; note?: string; first?: boolean }) {
  const t = usePageColors();
  const phone = useCompact();
  return (
    <View
      style={[
        styles.row,
        phone ? styles.rowPhone : styles.rowWide,
        !first && [styles.border, { borderTopColor: t.hairline }],
      ]}
    >
      <View style={[styles.head, !phone && styles.fill]}>
        <LineIcon icon={icon} size={24} color={t.onSurfaceVariant} />
        <View style={styles.fill}>
          <Text
            style={[
              styles.label,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {name}
          </Text>
          {!!note && (
            <Text
              style={{
                color: t.onSurfaceVariant,
                fontSize: sizes.fs.label,
                lineHeight: sizes.fs.label * 1.45,
              }}
            >
              {note}
            </Text>
          )}
        </View>
      </View>
      <View style={!phone && styles.side}>
        <Buttons {...rest} label={name} stack={false} height={56} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: 10 },
  stack: { gap: 8 },
  button: {
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 2,
    borderRadius: 12,
  },
  even: { flex: 1, minWidth: 0 },
  wide: { alignItems: 'flex-start' },
  off: { opacity: 0.45 },
  label: { fontWeight: '600' },
  middle: { textAlign: 'center' },
  question: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { marginBottom: 10, fontWeight: '600' },
  row: { paddingVertical: 8, paddingHorizontal: 20 },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowPhone: { gap: 8 },
  border: { borderTopWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  fill: { flex: 1, minWidth: 0 },
  side: { width: 396 },
});
