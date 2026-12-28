// Shared: choice cards (.r-choice-cards): an icon chip over the label, radio at the top end.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useNarrow } from '@components/layout/layout';
import { Radio } from './ModeCards';
import { useWebTokens } from '@theme/webTokens';

interface Props<V extends string> {
  options: { value: V; label: string; desc?: string; icon?: React.ReactNode }[];
  value: V | null;
  onChange: (value: V) => void;
  disabled?: boolean;
  /** Side by side, on wide screens. */
  across?: number;
}

export default function ChoiceCards<V extends string>({
  options,
  value,
  onChange,
  disabled,
  across = 2,
}: Props<V>) {
  const t = useWebTokens();
  const car = sizes.button.height > 48;
  const columns = useNarrow() ? 1 : across;
  const pad = car ? 18 : 14;
  return (
    <View style={styles.grid}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            style={[styles.cell, { width: `${100 / columns}%` }]}
          >
            <View
              style={[
                styles.card,
                { padding: pad, paddingEnd: car ? 52 : 44 },
                on
                  ? { backgroundColor: t.primarySoft, borderColor: t.primary }
                  : { backgroundColor: t.cssWell, borderColor: 'transparent' },
              ]}
            >
              {o.icon && (
                <View
                  style={[
                    styles.chip,
                    car && styles.chipCar,
                    { backgroundColor: t.cssWell2 },
                  ]}
                >
                  {o.icon}
                </View>
              )}
              <Text
                style={[
                  styles.label,
                  {
                    color: t.onSurface,
                    fontSize: car ? sizes.fs.title : sizes.fs.body,
                  },
                ]}
              >
                {o.label}
              </Text>
              {o.desc && (
                <Text
                  style={[
                    styles.desc,
                    {
                      color: t.onSurfaceVariant,
                      fontSize: sizes.fs.label,
                      lineHeight: sizes.fs.label * 1.45,
                    },
                  ]}
                >
                  {o.desc}
                </Text>
              )}
              <View style={[styles.radio, { top: pad, end: pad }]}>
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
  chip: {
    width: 36,
    height: 36,
    marginBottom: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCar: { width: 44, height: 44 },
  label: { fontWeight: '600', lineHeight: 21 },
  desc: { marginTop: 2 },
  radio: { position: 'absolute' },
});
