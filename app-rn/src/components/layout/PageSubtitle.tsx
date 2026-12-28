import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';

/** Native screens' top subtitle (fragment_network.xml and friends): BodyMedium, onSurfaceVariant. */
export default function PageSubtitle({ text }: { text: string }) {
  const t = useTheme();
  return (
    <Text
      style={[
        styles.text,
        { color: t.onSurfaceVariant, paddingHorizontal: sizes.pagePadH },
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { paddingTop: 20, fontSize: 14, lineHeight: 20, letterSpacing: 0.25 },
});
