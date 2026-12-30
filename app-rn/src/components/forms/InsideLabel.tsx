// Shared: a field's label inside its box (.md-label): in the middle while empty, small at the top otherwise.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';

export default function InsideLabel({
  text,
  up,
  active = false,
}: {
  text: string;
  up: boolean;
  /** Being typed in. */
  active?: boolean;
}) {
  const t = usePageColors();
  const { height, labelAt } = sizes.field;
  const line = up ? 16 : 22;
  return (
    <Text
      numberOfLines={1}
      style={[
        styles.label,
        {
          top: (up ? labelAt : height / 2) - line / 2 - 1,
          lineHeight: line,
          fontSize: up ? sizes.fs.caption : sizes.fs.body,
          color: active ? t.primary : t.onSurfaceVariant,
        },
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', start: 15, end: 15, pointerEvents: 'none' },
});
