// Shared: a thin line between a card's rows.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@theme/colors';

export default function Divider({ inset = false }: { inset?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.line,
        { backgroundColor: t.outlineVariant },
        inset && styles.inset,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  line: { height: 1 },
  /** Fainter, and not up to the card's edges. */
  inset: { marginHorizontal: 20, opacity: 0.5 },
});
