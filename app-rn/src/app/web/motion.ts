// Browser: movement that runs on its own, as CSS. React Native's types don't know these styles.
import type { ViewStyle } from 'react-native';

const css = (style: object) =>
  matchMedia('(prefers-reduced-motion: reduce)').matches
    ? {}
    : (style as ViewStyle);

const animation = (
  frames: object,
  seconds: number,
  easing = 'ease-in-out',
): ViewStyle =>
  css({
    animationKeyframes: frames,
    animationDuration: `${seconds}s`,
    animationTimingFunction: easing,
    animationIterationCount: 'infinite',
  });

export const PULSE = animation(
  { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.5 } },
  2,
);

/** The light that runs along the battery while charging. */
export const sweep = (seconds: number) =>
  animation(
    {
      '0%': { width: '0%', opacity: 0 },
      '15%, 85%': { opacity: 0.85 },
      '100%': { width: '100%', opacity: 0 },
    },
    seconds,
    'cubic-bezier(0.4, 0, 0.6, 1)',
  );

export const transition = (
  property: string,
  ms: number,
  easing = 'cubic-bezier(0.4, 0, 0.2, 1)',
): ViewStyle =>
  css({
    transitionProperty: property,
    transitionDuration: `${ms}ms`,
    transitionTimingFunction: easing,
  });
