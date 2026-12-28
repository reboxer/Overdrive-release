// Shared: a round button with an icon.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';

export interface RoundButtonProps {
  icon?: LineArt;
  /** Read aloud. */
  label: string;
  onPress: () => void;
  size?: number;
  iconSize?: number;
  color?: string;
  back?: string;
  /** A line around it. */
  ring?: string;
  /** For a button that stays on. */
  pressed?: boolean;
  /** For a button that opens something. */
  expanded?: boolean;
  disabled?: boolean;
  /** In place of the icon. */
  children?: React.ReactNode;
}

export default function RoundButton({
  icon,
  label,
  onPress,
  size = sizes.button.height,
  iconSize = 18,
  color,
  back,
  ring,
  pressed,
  expanded,
  disabled = false,
  children,
}: RoundButtonProps) {
  const t = useWebTokens();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: pressed, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { width: size, height: size, backgroundColor: back ?? t.cssWell2 },
        ring !== undefined && { borderWidth: 2, borderColor: ring },
        disabled && styles.off,
      ]}
    >
      {children ||
        (icon && (
          <LineIcon
            icon={icon}
            size={iconSize}
            color={color ?? t.onSurfaceVariant}
          />
        ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  off: { opacity: 0.38 },
});
