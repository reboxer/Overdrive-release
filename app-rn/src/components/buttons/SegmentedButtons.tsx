// Shared: M3 segmented buttons (MaterialButtonToggleGroup of outlined buttons), one choice selected. Paper's cut a
// label that needs two lines.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';

interface Props<K extends string> {
  options: { key: K; label: string }[];
  /** null: none of them. */
  value: K | null;
  onChange: (key: K) => void;
  disabled?: boolean;
}

export default function SegmentedButtons<K extends string>({
  options,
  value,
  onChange,
  disabled = false,
}: Props<K>) {
  const t = useTheme();
  return (
    <View style={[styles.group, disabled && styles.off]}>
      {options.map((o, i) => {
        const on = o.key === value;
        const first = i === 0;
        const last = i === options.length - 1;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.key)}
            style={[
              styles.button,
              {
                borderColor: t.outline,
                backgroundColor: on ? t.secondaryContainer : 'transparent',
                borderTopLeftRadius: first ? 20 : 0,
                borderBottomLeftRadius: first ? 20 : 0,
                borderTopRightRadius: last ? 20 : 0,
                borderBottomRightRadius: last ? 20 : 0,
                marginStart: first ? 0 : -1,
              },
            ]}
          >
            <Text
              numberOfLines={2}
              style={[
                m3.labelLarge,
                styles.label,
                { color: on ? t.onSecondaryContainer : t.onSurface },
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

const styles = StyleSheet.create({
  group: { flexDirection: 'row' },
  off: { opacity: 0.38 },
  label: { flexShrink: 1, textAlign: 'center' },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    marginVertical: 4,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
});
