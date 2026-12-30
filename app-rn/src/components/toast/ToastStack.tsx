// Shared: the messages (AppToast's chips; styles.css .toast), the newest at the bottom.
import React from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { resolveValue, useToaster, type Toast } from 'react-hot-toast/headless';
import { useFade } from '@hooks/useFade';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';

const IN_MS = 300;
const OUT_MS = 400;
const OPTIONS = { duration: 3000, removeDelay: OUT_MS };
const web = Platform.OS === 'web';

function Chip({ toast }: { toast: Toast }) {
  const t = useTheme();
  const { visible } = toast;
  const shown = useFade(visible, visible ? IN_MS : OUT_MS, 0);
  const translateY = shown.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.chip,
        {
          backgroundColor: web ? t.page.wellStrong : t.surfaceContainerHighest,
          borderColor: web ? t.page.outlineVariant : t.outlineVariant,
          opacity: shown,
          transform: [{ translateY }],
        },
      ]}
    >
      {toast.icon}
      <Text
        style={[styles.text, { color: web ? t.page.onSurface : t.onSurface }]}
      >
        {resolveValue(toast.message, toast)}
      </Text>
    </Animated.View>
  );
}

export default function ToastStack({
  start,
  bottom,
  top = null,
}: {
  start: number;
  bottom: number;
  /** Given, they are there and not at the bottom. */
  top?: number | null;
}) {
  const { toasts } = useToaster(OPTIONS);
  return (
    <View
      pointerEvents="none"
      style={[styles.stack, { start }, top === null ? { bottom } : { top }]}
    >
      {toasts.map(toast => (
        <Chip key={toast.id} toast={toast} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    position: 'absolute',
    end: 0,
    zIndex: 1000,
    gap: 8,
    paddingHorizontal: 24,
    // The newest comes first in the list.
    flexDirection: 'column-reverse',
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  text: {
    flexShrink: 1,
    maxWidth: 360,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.25,
    ...medium,
  },
});
