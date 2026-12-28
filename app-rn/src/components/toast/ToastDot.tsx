// Shared: what kind of message it is.
import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@theme/colors';

export type ToastKind = 'success' | 'error' | 'warn' | 'info';

export default function ToastDot({ kind }: { kind: ToastKind }) {
  const t = useTheme();
  const backgroundColor = {
    success: t.statusSuccess,
    warn: t.statusWarning,
    error: t.error,
    info: t.tertiary,
  }[kind];
  return (
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor }} />
  );
}
