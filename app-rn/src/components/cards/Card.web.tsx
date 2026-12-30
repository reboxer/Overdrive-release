// Browser: a settings card (bg-elevated, hairline border, 12px corners).
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { usePageColors } from '@theme/colors';

interface Props {
  children: React.ReactNode;
  padded?: boolean;
  /** Tinted with the brand colour (the Ko-fi card). */
  accent?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function Card({
  children,
  padded = false,
  accent = false,
  style,
}: Props) {
  const t = usePageColors();
  return (
    <View
      style={[
        styles.card,
        padded && styles.padded,
        accent
          ? { backgroundColor: t.primarySoftCard, borderColor: t.primaryRing }
          : { backgroundColor: t.well, borderColor: t.hairline },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  padded: { padding: 16 },
});
