// Shared: a status pill (.status-badge active / inactive / errored).
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

type BadgeState = 'active' | 'inactive' | 'errored';

export default function StatusBadge({
  state,
  text,
}: {
  state: BadgeState;
  text: string;
}) {
  const t = useWebTokens();
  const look = {
    active: { backgroundColor: t.successSoft, color: t.online },
    inactive: { backgroundColor: t.cssWell2, color: t.onSurfaceVariant },
    errored: { backgroundColor: t.badSoft, color: t.bad },
  }[state];
  return (
    <Text
      accessibilityRole="text"
      style={[styles.badge, look, { fontSize: sizes.fs.caption }]}
    >
      {text.toUpperCase()}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'center',
    flexShrink: 0,
    maxWidth: '60%',
    minHeight: 28,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
