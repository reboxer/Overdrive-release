// Car: the small capitals over a group of things.
import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';

export default function Overline({
  text,
  color,
  style,
}: {
  text: string;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const t = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[
        m3.labelMedium,
        styles.overline,
        { color: color ?? t.onSurfaceVariant },
        style,
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  overline: { letterSpacing: 0.7, textTransform: 'uppercase' },
});
