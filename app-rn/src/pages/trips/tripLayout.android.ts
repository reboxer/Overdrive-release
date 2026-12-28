// Car: the trips.html rules for the in-car WebView (data-android-embed, touch), by the page's width.
import { sizes } from '@theme/sizes';
import { usePageWidth } from '@components/layout/pageSize';
import type { TripLayout } from './tripLayoutTypes';

const wide: TripLayout = {
  wide: true,
  primaryWidth: 248,
  cardMinHeight: 112,
  cardPad: { top: 14, end: 8, bottom: 14, start: 18 },
  colGap: 20,
  capsuleCols: 4,
  capsuleColGap: 16,
  iconGap: 10,
  metricValueFs: sizes.fs.body,
  badge: { size: 56, radius: 18, font: 22 },
  actionWidth: 56,
  deleteSize: 56,
  deleteTouch: true,
  filter: { height: 56, padH: 22, checkGap: 8, font: sizes.fs.body },
  custom: { height: 62, padStart: 18, padEnd: 22 },
  summaryCols: 0,
  summaryPad: { v: 14, h: 16 },
  summaryValueFs: sizes.fs.headline,
  dayFs: sizes.fs.body,
  moreFs: sizes.fs.body,
};

/** Below 1024: the metrics go under the time and distance. */
const stacked: TripLayout = {
  ...wide,
  wide: false,
  cardMinHeight: 0,
  cardPad: { top: 16, end: 8, bottom: 16, start: 16 },
  colGap: 12,
  summaryCols: 4,
};

const small: TripLayout = {
  ...stacked,
  capsuleCols: 2,
  capsuleColGap: 12,
  summaryCols: 2,
};

export function useTripLayout(): TripLayout {
  const width = usePageWidth();
  return width >= 1024 ? wide : width >= 600 ? stacked : small;
}
