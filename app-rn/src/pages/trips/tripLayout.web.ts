// Browser: the trips.html media queries, by window width.
import { useWindowDimensions } from 'react-native';
import { sizes } from '@theme/sizes';
import type { TripLayout } from './tripLayoutTypes';

export function useTripLayout(): TripLayout {
  const { width } = useWindowDimensions();
  const wide = width >= 1280;
  const small = width <= 480;
  const narrow = width <= 599;
  return {
    wide,
    primaryWidth: 232,
    cardMinHeight: wide ? 96 : 0,
    cardPad: wide
      ? { top: 14, end: 8, bottom: 14, start: 18 }
      : small
      ? { top: 14, end: 6, bottom: 14, start: 14 }
      : { top: 16, end: 8, bottom: 16, start: 16 },
    colGap: wide ? 20 : small ? 10 : 12,
    capsuleCols: narrow ? 2 : 4,
    capsuleColGap: narrow ? 12 : 16,
    iconGap: small ? 8 : 10,
    metricValueFs: small ? sizes.fs.label : sizes.fs.body,
    badge: { size: 48, radius: 16, font: 20 },
    actionWidth: 44,
    deleteSize: 40,
    deleteTouch: false,
    filter: {
      height: 38,
      padH: small ? 11 : 14,
      checkGap: small ? 6 : 8,
      font: sizes.fs.label,
    },
    custom: { height: 44, padStart: small ? 10 : 12, padEnd: small ? 14 : 16 },
    summaryCols: narrow ? 2 : width <= 1023 ? 4 : 0,
    summaryPad: small ? { v: 12, h: 14 } : { v: 14, h: 16 },
    summaryValueFs: small ? 20 : sizes.fs.headline,
    dayFs: sizes.fs.label,
    moreFs: sizes.fs.label,
  };
}
