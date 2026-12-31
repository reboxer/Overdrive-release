// Shared: small choices side by side; the chosen ones are coloured.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { XIcon } from '@components/icons/lucide';

export default function SmallChips({
  options,
  selected,
  onToggle,
  removable = false,
  solid = false,
}: {
  options: { key: string; label: string }[];
  selected: string[];
  onToggle: (key: string, on: boolean) => void;
  /** A press takes it off the list. */
  removable?: boolean;
  /** The chosen ones filled with the main colour. */
  solid?: boolean;
}) {
  const t = usePageColors();
  return (
    <View style={styles.chips}>
      {options.map(({ key, label }) => {
        const on = selected.includes(key);
        const color = !on
          ? t.onSurfaceVariant
          : solid
          ? t.onPrimary
          : t.primary;
        return (
          <Pressable
            key={key}
            accessibilityRole={removable ? 'button' : 'checkbox'}
            accessibilityLabel={
              removable ? `${tr('safekeep.remove')}: ${label}` : undefined
            }
            accessibilityState={removable ? undefined : { checked: on }}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            onPress={() => onToggle(key, !on)}
            style={[
              styles.chip,
              {
                borderColor: on ? t.primary : t.outlineVariant,
                backgroundColor: !on
                  ? t.well
                  : solid
                  ? t.primary
                  : t.primaryContainer,
              },
            ]}
          >
            <Text style={[styles.chipText, { color }]}>{label}</Text>
            {removable && <LineIcon icon={XIcon} size={12} color={color} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 999,
  },
  chipText: { fontSize: 13 },
});
