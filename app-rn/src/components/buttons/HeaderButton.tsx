// Shared: a pill button at the top of an opened item (.detail-back-btn).
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@components/icons/lucide';

export const HEADER_ICON = {
  back: ArrowLeftIcon,
  previous: ChevronLeftIcon,
  next: ChevronRightIcon,
};

export default function HeaderButton({
  icon,
  label,
  iconAfter = false,
  iconOnly = false,
  disabled = false,
  onPress,
}: {
  icon: LineArt;
  label: string;
  iconAfter?: boolean;
  iconOnly?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const t = useWebTokens();
  const car = sizes.button.height > 48;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { minHeight: car ? 56 : 44, backgroundColor: t.cssWell },
        iconAfter && styles.iconAfter,
        iconOnly && [styles.iconOnly, { width: car ? 56 : 44 }],
        disabled && styles.off,
      ]}
    >
      <LineIcon icon={icon} size={18} color={t.onSurface} />
      {!iconOnly && (
        <Text
          style={[
            styles.label,
            {
              color: t.onSurface,
              fontSize: car ? sizes.fs.body : sizes.fs.label,
            },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingStart: 12,
    paddingEnd: 16,
    borderRadius: 999,
  },
  iconAfter: {
    flexDirection: 'row-reverse',
    paddingStart: 16,
    paddingEnd: 12,
  },
  iconOnly: { paddingStart: 0, paddingEnd: 0 },
  off: { opacity: 0.38 },
  label: { fontWeight: '600' },
});
