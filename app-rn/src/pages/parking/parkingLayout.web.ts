// Browser: the parking.html media queries, by window width.
import { useWindowDimensions } from 'react-native';
import { sizes } from '@theme/sizes';
import type { ParkingLayout } from './parkingLayoutTypes';

export function useParkingLayout(): ParkingLayout {
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const phone = width <= 599;
  const small = width <= 480;
  return {
    wide,
    phone,
    metricCols: phone ? 2 : 3,
    metricColGap: phone ? 12 : 20,
    iconGap: small ? 8 : 10,
    metricFs: small ? sizes.fs.label : sizes.fs.body,
    cardMinHeight: wide ? 96 : 0,
    cardPad: wide
      ? { top: 14, end: 8, bottom: 14, start: 18 }
      : small
      ? { top: 14, end: 6, bottom: 14, start: 14 }
      : { top: 16, end: 8, bottom: 16, start: 16 },
    colGap: wide ? 20 : small ? 10 : 12,
    actionWidth: 44,
    chipHeight: 24,
    smallFs: sizes.fs.caption,
    subFs: sizes.fs.label,
    heroPad: phone ? 16 : 20,
    heroGap: phone ? 14 : 18,
    heroIcon: phone
      ? { size: 48, radius: 16, glyph: 24 }
      : { size: 60, radius: 20, glyph: 30 },
    heroValueFs: sizes.fs.body,
    filter: {
      height: 40,
      padH: phone ? 10 : 16,
      checkGap: 8,
      font: sizes.fs.label,
    },
  };
}
