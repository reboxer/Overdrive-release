// Shared: React Native Paper's theme from the app's own colours, so its fields, radio buttons and buttons
// match the classic Material 3 widgets.
import { useMemo } from 'react';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';
import { useColorScheme } from './scheme';
import { useTheme } from './colors';

export function usePaperTheme(): MD3Theme {
  const t = useTheme();
  const light = useColorScheme() === 'light';
  return useMemo(() => {
    const base = light ? MD3LightTheme : MD3DarkTheme;
    return {
      ...base,
      // Widgets use 8dp corners (card_radius_accent).
      roundness: 2,
      colors: {
        ...base.colors,
        primary: t.primary,
        onPrimary: t.onPrimary,
        primaryContainer: t.primaryContainer,
        onPrimaryContainer: t.onPrimaryContainer,
        secondaryContainer: t.secondaryContainer,
        onSecondaryContainer: t.onSecondaryContainer,
        background: t.background,
        surface: t.surfaceContainer,
        onSurface: t.onSurface,
        surfaceVariant: t.surfaceContainerHighest,
        onSurfaceVariant: t.onSurfaceVariant,
        outline: t.outline,
        outlineVariant: t.outlineVariant,
        error: t.error,
        errorContainer: t.errorContainer,
        onErrorContainer: t.onErrorContainer,
        elevation: {
          ...base.colors.elevation,
          level3: t.surfaceContainerHigh,
        },
      },
    };
  }, [t, light]);
}
