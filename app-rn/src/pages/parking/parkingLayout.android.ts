// Car: the parking.html rules for the in-car WebView (data-android-embed), by the page's width.
import { sizes } from '@theme/sizes';
import { usePageWidth } from '@components/layout/pageSize';
import type { ParkingLayout } from './parkingLayoutTypes';

const wide: ParkingLayout = {
  wide: true,
  phone: false,
  metricCols: 3,
  metricColGap: 20,
  iconGap: 10,
  metricFs: sizes.fs.body,
  cardMinHeight: 112,
  cardPad: { top: 14, end: 8, bottom: 14, start: 18 },
  colGap: 20,
  actionWidth: 56,
  chipHeight: 28,
  smallFs: sizes.fs.label,
  subFs: sizes.fs.body,
  heroPad: 20,
  heroGap: 18,
  heroIcon: { size: 72, radius: 22, glyph: 34 },
  heroValueFs: sizes.fs.title,
  filter: { height: 56, padH: 22, checkGap: 8, font: sizes.fs.body },
};

/** Below 1024: a stay's facts go under its duration. */
const stacked: ParkingLayout = {
  ...wide,
  wide: false,
  cardPad: { top: 16, end: 8, bottom: 16, start: 16 },
  colGap: 12,
};

const small: ParkingLayout = {
  ...stacked,
  phone: true,
  metricCols: 2,
  metricColGap: 12,
  heroPad: 16,
  heroGap: 14,
};

export function useParkingLayout(): ParkingLayout {
  const width = usePageWidth();
  return width >= 1024 ? wide : width >= 600 ? stacked : small;
}
