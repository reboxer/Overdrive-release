// Car: Widget.Overdrive.Revamp.Card (surfaceContainer, 12dp corners, 16dp padding) and its CardTitle.
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';

export function DashCard({
  children,
  onPress,
  style,
  label,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={onPress ? { color: t.outlineVariant } : undefined}
      style={[styles.card, { backgroundColor: t.surfaceContainer }, style]}
    >
      {children}
    </Pressable>
  );
}

export function CardTitle({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <Text style={[styles.title, { color: t.onSurface }]} numberOfLines={1}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, overflow: 'hidden', padding: 16 },
  title: { ...medium, fontSize: 16, lineHeight: 24 },
});
