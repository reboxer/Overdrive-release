// Browser: the Dashboard's colours beside the theme's, and what it changes with the window's width.
import { usePageWidth } from '@components/layout/pageSize';
import { useTheme } from '@theme/colors';
import { useColorScheme } from '@theme/scheme';

/** Fingers get larger targets than a mouse. */
export const TOUCH = matchMedia('(pointer: coarse)').matches;

/** What React Native Web tells a Pressable's style; React Native only knows `pressed`. */
export interface Press {
  pressed: boolean;
  hovered?: boolean;
}

export function useDashColors() {
  const light = useColorScheme() === 'light';
  const { page, onPrimaryContainer } = useTheme();
  return {
    ...page,
    light,
    onPrimaryContainer,
    hover: light ? 'rgba(24, 28, 26, 0.05)' : 'rgba(222, 228, 224, 0.06)',
    /** Behind an icon on the main key. */
    onMain: light ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.12)',
  };
}

export type DashColors = ReturnType<typeof useDashColors>;

export function useDashSize() {
  const w = usePageWidth();
  const phone = w < 600;
  const tiny = w <= 380;
  const tight = w >= 1024 && w < 1280;
  const pick = (...steps: [least: number, value: number][]) =>
    steps.find(([least]) => w >= least)![1];
  return {
    phone,
    tiny,
    tight,
    /** Two by two instead of three. */
    pairs: phone || tight,
    /** The car's five facts in two rows. */
    folded: phone || (w >= 1024 && w < 1360),
    /** Beside the AI's summary the charging card is narrow. */
    slim: w >= 1024 && w < 1440,
    cols: phone ? 1 : w < 1024 ? 2 : 4,
    gap: phone ? 12 : 16,
    pad: phone ? 16 : 20,
    radius: phone ? 22 : 24,
    /** The charge's size, the car's width and the room beside it. */
    soc: pick([1440, 76], [600, 64], [381, 52], [0, 46]),
    car: pick(
      [1600, 260],
      [1440, 240],
      [1280, 190],
      [1024, 170],
      [600, 220],
      [381, 112],
      [0, 96],
    ),
    beside: tiny ? 12 : phone ? 14 : 20,
  };
}
