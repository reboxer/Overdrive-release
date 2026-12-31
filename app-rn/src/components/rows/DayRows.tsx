// Shared: figures and lists of the one-page Trips and Charging: a value over its label, and a card per day with a line
// for each thing that happened.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import LineIcon from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import { ChevronRightIcon } from '@components/icons/lucide';

export function Cell({
  figure: { value, unit, label },
  half = false,
  whole = false,
  large = false,
}: {
  figure: { value: string; unit?: string; label?: string };
  /** Two in a row. */
  half?: boolean;
  /** A row of its own. */
  whole?: boolean;
  /** The one that matters most. */
  large?: boolean;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const color = t.onSurfaceVariant;
  return (
    <View style={[styles.cell, half && styles.half, whole && styles.whole]}>
      <Text
        style={[
          styles.figure,
          { color: t.onSurface, fontSize: large ? 32 : phone ? 18 : 20 },
        ]}
      >
        {value}
        {!!unit && (
          <Text style={{ color, fontSize: phone ? 12 : sizes.fs.label }}>
            {` ${unit}`}
          </Text>
        )}
      </Text>
      {!!label && (
        <Text style={{ color, fontSize: sizes.fs.label }}>{label}</Text>
      )}
    </View>
  );
}

export function DayRow({
  time,
  first,
  onPress,
  children,
}: {
  time: string;
  first: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  const phone = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        phone && styles.rowPhone,
        !first && [styles.line, { borderTopColor: t.hairline }],
        pressed && { backgroundColor: t.press },
      ]}
    >
      <Text
        style={[
          phone ? styles.timePhone : styles.time,
          { color: t.onSurfaceVariant, fontSize: phone ? 14 : sizes.fs.body },
        ]}
      >
        {time}
      </Text>
      <View style={styles.fill}>{children}</View>
      <LineIcon icon={ChevronRightIcon} size={22} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

export function DayCard({
  day,
  children,
}: {
  day: string;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  const tile = useTile();
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.day, { color: t.onSurfaceVariant }]}
      >
        {day}
      </Text>
      <View style={[styles.card, tile]}>{children}</View>
    </>
  );
}

const styles = StyleSheet.create({
  cell: { flexGrow: 1, flexBasis: 0, minWidth: 0, padding: 8, gap: 2 },
  // A width: the app keeps a flexBasis in percent from before the card had its final width.
  half: { flexGrow: 0, flexBasis: 'auto', width: '50%' },
  whole: { flexBasis: 'auto', width: '100%' },
  figure: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  card: { borderRadius: 20, overflow: 'hidden' },
  day: {
    marginTop: 12,
    marginBottom: 8,
    marginHorizontal: 4,
    fontSize: sizes.fs.body,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 20,
  },
  rowPhone: {
    minHeight: 72,
    paddingVertical: 10,
    paddingStart: 16,
    paddingEnd: 14,
  },
  line: { borderTopWidth: 1 },
  fill: { flex: 1, minWidth: 0 },
  time: { width: 104 },
  timePhone: { width: 72 },
});
