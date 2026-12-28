// The web pages' surface tokens under their CSS names (the theme's well / well2 are swapped:
// theme well2 = CSS --well, theme well = CSS --well-2).
import { useTheme } from './colors';

export function useWebTokens() {
  const w = useTheme().web;
  return {
    ...w,
    tile: w.tile,
    cssWell: w.well2,
    cssWell2: w.well,
    outline: w.muted,
    outlineVariant: w.cardBorder,
    onSurface: w.text,
    onSurfaceVariant: w.sub,
    secondaryContainer: w.tabActiveBg,
    onSecondaryContainer: w.tabActiveText,
  };
}

export type WebTokens = ReturnType<typeof useWebTokens>;
