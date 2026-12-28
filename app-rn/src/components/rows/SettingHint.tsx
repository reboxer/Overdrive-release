// Shared: a free-standing hint block (.setting-hint outside a row): well background, rounded.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

export default function SettingHint({
  text,
  dim = false,
}: {
  text: string;
  dim?: boolean;
}) {
  const t = useWebTokens();
  const fs = sizes.fs.label;
  return (
    <Text
      style={[
        styles.hint,
        dim && styles.dim,
        {
          backgroundColor: t.cssWell,
          color: t.onSurfaceVariant,
          fontSize: fs,
          lineHeight: fs * 1.5,
        },
      ]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  hint: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginVertical: 8,
    overflow: 'hidden',
  },
  dim: { opacity: 0.45 },
});
