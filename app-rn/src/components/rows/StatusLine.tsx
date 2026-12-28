// Shared: how the last action on a card went (.tg-status-msg), in the tone of its outcome.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

export interface StatusMessage {
  kind: 'info' | 'success' | 'error';
  text: string;
}

export default function StatusLine({
  message,
}: {
  message: StatusMessage | null;
}) {
  const t = useWebTokens();
  if (!message) return null;
  const look = {
    info: { backgroundColor: t.cssWell, color: t.onSurfaceVariant },
    success: { backgroundColor: t.primarySoft, color: t.primary },
    error: { backgroundColor: t.badSoft, color: t.bad },
  }[message.kind];
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[
        styles.line,
        look,
        { fontSize: sizes.fs.label, lineHeight: sizes.fs.label * 1.45 },
      ]}
    >
      {message.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
