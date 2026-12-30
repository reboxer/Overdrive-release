// Shared: the Widgets page's own small pieces (.gw-seg, .gw-order, .gw-note).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Radio } from '@components/forms/ModeCards';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';

export function RadioChips<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
}) {
  const t = usePageColors();
  return (
    <View accessibilityRole="radiogroup" style={styles.chips}>
      {options.map(o => (
        <Pressable
          key={o.value}
          accessibilityRole="radio"
          accessibilityState={{ checked: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[styles.chip, { borderColor: t.hairline }]}
        >
          <Radio on={o.value === value} color={t.primary} ring={t.outline} />
          <Text style={[styles.chipText, { color: t.onSurface }]}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Arrow({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: LineArt;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.arrow,
        { borderColor: t.hairline },
        pressed && { backgroundColor: t.press },
        disabled && styles.off,
      ]}
    >
      <LineIcon icon={icon} size={16} color={t.onSurface} />
    </Pressable>
  );
}

export function PlainNote({ text }: { text: string }) {
  const t = usePageColors();
  return <Text style={[styles.note, { color: t.onSurface }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 10,
    paddingStart: 14,
    paddingEnd: 16,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipText: { fontSize: 16, lineHeight: 19 },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.3 },
  note: { marginTop: 12, fontSize: 13, lineHeight: 18, opacity: 0.7 },
});
