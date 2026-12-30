// Shared: radio cards (.mode-selector of .mode-card): icon chip, name, description, radio.
// Tiles (.rec-modes) put the chip and radio on top with the text under them.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { usePageWidth } from '@components/layout/pageSize';

export interface ModeOption<V extends string> {
  value: V;
  name: string;
  desc: string;
  icon?: LineArt;
  /** Can't be chosen now. */
  disabled?: boolean;
}

interface Props<V extends string> {
  options: ModeOption<V>[];
  value: V | null;
  onChange: (value: V) => void;
  columns: number;
  tiles?: boolean;
  /** Dimmed and inert while the car's value loads (aria-busy). */
  busy?: boolean;
}

export function Radio({
  on,
  color,
  ring,
}: {
  on: boolean;
  color: string;
  ring: string;
}) {
  return (
    <View style={[styles.radio, { borderColor: on ? color : ring }]}>
      {on && <View style={[styles.dot, { backgroundColor: color }]} />}
    </View>
  );
}

export default function ModeCards<V extends string>({
  options,
  value,
  onChange,
  columns,
  tiles = false,
  busy = false,
}: Props<V>) {
  const t = usePageColors();
  // Text beside the chip needs the whole width of a small screen.
  const alone = usePageWidth() < 600 && !tiles;
  const car = sizes.button.height > 48;
  // The car draws the row cards smaller.
  const small = car && !tiles;
  const pad = tiles ? (car ? 18 : 14) : car ? 12 : 16;
  const nameSize = tiles ? sizes.fs.body : car ? 13 : 14;
  const descSize = tiles ? sizes.fs.label : car ? 11 : 12;
  return (
    <View accessibilityRole="radiogroup" style={styles.grid}>
      {options.map(o => {
        const on = o.value === value;
        const off = busy || !!o.disabled;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: off }}
            disabled={off}
            onPress={() => onChange(o.value)}
            style={[styles.cell, { width: `${100 / (alone ? 1 : columns)}%` }]}
          >
            <View
              style={[
                styles.card,
                tiles ? styles.tile : styles.rowCard,
                small && styles.rowSmall,
                { padding: pad, paddingEnd: tiles ? pad : 44 },
                on
                  ? { backgroundColor: t.primarySoft, borderColor: t.primary }
                  : { backgroundColor: t.well, borderColor: 'transparent' },
                off && styles.busy,
              ]}
            >
              {!!o.icon && (
                <View
                  style={[
                    styles.chip,
                    tiles ? styles.chipTile : styles.chipRow,
                    small && styles.chipSmall,
                    { backgroundColor: on ? t.primary : t.wellStrong },
                  ]}
                >
                  <LineIcon
                    icon={o.icon}
                    size={tiles ? 20 : car ? 16 : 22}
                    color={on ? t.onPrimary : t.onSurfaceVariant}
                  />
                </View>
              )}
              <View style={tiles ? undefined : styles.body}>
                <Text
                  style={[
                    styles.name,
                    {
                      color: t.onSurface,
                      fontSize: nameSize,
                    },
                  ]}
                >
                  {o.name}
                </Text>
                <Text
                  style={[
                    styles.desc,
                    {
                      color: t.onSurfaceVariant,
                      fontSize: descSize,
                      lineHeight: descSize * 1.4,
                    },
                  ]}
                >
                  {o.desc}
                </Text>
              </View>
              <View
                style={[
                  styles.radioSlot,
                  tiles ? { top: pad, end: pad } : styles.radioMiddle,
                ]}
              >
                <Radio on={on} color={t.primary} ring={t.outline} />
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -6 },
  cell: { padding: 6 },
  card: { flex: 1, borderWidth: 1, borderRadius: 14 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    minHeight: 88,
  },
  rowSmall: { gap: 24, minHeight: 0 },
  tile: { flexDirection: 'column' },
  busy: { opacity: 0.55 },
  chip: { alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  chipRow: { width: 44, height: 44 },
  chipSmall: { width: 32, height: 32, borderRadius: 9 },
  chipTile: { width: 40, height: 40, marginBottom: 12 },
  body: { flex: 1, minWidth: 0 },
  name: { fontWeight: '600', lineHeight: 18 },
  desc: { marginTop: 2 },
  radioSlot: { position: 'absolute' },
  radioMiddle: { end: 14, top: 0, bottom: 0, justifyContent: 'center' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
