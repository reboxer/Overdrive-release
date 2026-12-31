// Shared: the car-look round button with only an icon.
import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@theme/colors';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';

export default function IconButton({
  icon,
  label,
  onPress,
  color,
  size = 24,
  box = 48,
  filled = false,
  disabled,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  /** Of the button around the icon. */
  box?: number;
  /** On a patch of its own, or of this colour. */
  filled?: boolean | string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    // The patch is on a view of its own: a ripple would take its place.
    <View
      style={[
        { width: box, height: box, borderRadius: box / 2 },
        filled && [
          styles.filled,
          {
            backgroundColor:
              filled === true ? t.surfaceContainerHighest : filled,
          },
        ],
        disabled && styles.off,
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        android_ripple={{ ...t.ripple, borderless: true }}
        style={styles.button}
      >
        <Icon name={icon} size={size} color={color ?? t.onSurfaceVariant} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  filled: { overflow: 'hidden' },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.38 },
});
