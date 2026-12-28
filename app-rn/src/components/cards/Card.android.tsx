// Car: an M3 card (MaterialCardView, surfaceContainer, 8dp corners, no elevation).
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@theme/colors';

interface Props {
  children: React.ReactNode;
  /** card_padding_hero (24dp) inside. */
  padded?: boolean;
  /** primaryContainer instead of surfaceContainer (the Ko-fi card). */
  accent?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function Card({
  children,
  padded = false,
  accent = false,
  style,
}: Props) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.card,
        padded && styles.padded,
        { backgroundColor: accent ? t.primaryContainer : t.surfaceContainer },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 8, overflow: 'hidden' },
  padded: { padding: 24 },
});
