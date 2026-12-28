// Shared: a filter chip that opens a menu (.nl-fchip); tinted while it filters. Without a label, an icon button.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { ChevronDownIcon } from '@components/icons/lucide';

export default function FilterChip({
  icon,
  label,
  hint,
  active = false,
  onPress,
}: {
  icon: LineArt;
  label?: string;
  /** What it is for, read aloud. */
  hint: string;
  active?: boolean;
  onPress: () => void;
}) {
  const t = useWebTokens();
  const car = sizes.button.height > 48;
  const height = car ? 56 : 40;
  const color = active ? t.onSecondaryContainer : t.onSurfaceVariant;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ? `${hint}: ${label}` : hint}
      onPress={onPress}
      style={[
        styles.chip,
        {
          minHeight: height,
          paddingHorizontal: car ? 18 : 12,
          borderColor: active ? 'transparent' : t.outlineVariant,
        },
        active && { backgroundColor: t.secondaryContainer },
        !label && { width: height, paddingHorizontal: 0 },
      ]}
    >
      <LineIcon icon={icon} size={18} color={color} />
      {label && (
        <>
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              { color, fontSize: car ? sizes.fs.body : sizes.fs.label },
            ]}
          >
            {label}
          </Text>
          <LineIcon icon={ChevronDownIcon} size={16} color={color} />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: 12,
  },
  label: { flexShrink: 1, marginStart: 8, marginEnd: 6, fontWeight: '600' },
});
