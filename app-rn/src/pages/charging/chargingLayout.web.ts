// Browser: the charging.html media queries, by window width.
import { useWindowDimensions } from 'react-native';
import { sizes } from '@theme/sizes';
import type { ChargingLayout } from './chargingLayoutTypes';

export function useChargingLayout(): ChargingLayout {
  const { width } = useWindowDimensions();
  const wide = width > 768;
  const small = width <= 480;
  const narrow = width <= 599;
  return {
    filter: {
      height: 38,
      padH: small ? 11 : 14,
      checkGap: small ? 6 : 8,
      font: sizes.fs.label,
    },
    custom: { height: 44, padStart: small ? 10 : 12, padEnd: small ? 14 : 16 },
    wide,
    cardMinHeight: wide ? 96 : 0,
    cardPad: wide
      ? { top: 14, end: 8, bottom: 14, start: 18 }
      : small
      ? { top: 14, end: 6, bottom: 14, start: 14 }
      : { top: 16, end: 8, bottom: 16, start: 16 },
    colGap: wide ? 20 : 10,
    iconGap: small ? 8 : 10,
    metricValueFs: small ? sizes.fs.label : sizes.fs.body,
    actionWidth: 44,
    chipHeight: 44,
    summaryCols: width >= 1280 ? 5 : narrow ? 2 : 3,
    summaryPad: narrow ? { v: 12, h: 14 } : { v: 14, h: 16 },
    summaryValueFs: narrow ? 20 : sizes.fs.headline,
    heroIcon: small
      ? { size: 48, radius: 16, glyph: 24 }
      : { size: 60, radius: 20, glyph: 30 },
    twoCols: wide,
    overviewRow: width > 1023,
    dayFs: sizes.fs.label,
    smallFs: sizes.fs.caption,
  };
}
