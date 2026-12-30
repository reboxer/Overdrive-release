// The timeline's colours: the car's own in the car, the web pages' in the browser. Everything else looks the same.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useTheme } from '@theme/colors';

const WEB = Platform.OS === 'web';

export function useTimelineColours() {
  const t = useTheme();
  return useMemo(() => {
    const p = t.page;
    return {
      text: WEB ? p.onSurface : t.onSurface,
      textSoft: WEB ? p.onSurfaceVariant : t.onSurfaceVariant,
      /** Behind the strip and the cards. */
      panel: WEB ? p.tile : t.surfaceContainer,
      raised: WEB ? p.well : t.surfaceContainerHigh,
      chosen: WEB ? p.wellStrong : t.surfaceContainerHighest,
      outline: WEB ? p.outline : t.outline,
      hairline: WEB ? p.outlineVariant : t.outlineVariant,
      accent: WEB ? p.primary : t.primary,
      onAccent: WEB ? p.onPrimary : t.onPrimary,
      warning: WEB ? p.warning : t.statusWarning,
      bad: WEB ? p.bad : t.error,
      /** The chosen one of several. */
      picked: t.primaryContainer,
      onPicked: t.onPrimaryContainer,
      ripple: t.ripple,
    };
  }, [t]);
}
