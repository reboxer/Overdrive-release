// Car: the charging.html rules for the in-car WebView (data-android-embed, touch), by the page's width.
import { sizes } from '@theme/sizes';
import { usePageWidth } from '@components/layout/pageSize';
import type { ChargingLayout } from './chargingLayoutTypes';

const wide: ChargingLayout = {
  filter: { height: 50, padH: 20, checkGap: 8, font: sizes.fs.body },
  custom: { height: 56, padStart: 18, padEnd: 22 },
  wide: true,
  cardMinHeight: 112,
  cardPad: { top: 14, end: 8, bottom: 14, start: 18 },
  colGap: 20,
  iconGap: 10,
  metricValueFs: sizes.fs.body,
  actionWidth: 56,
  chipHeight: 56,
  summaryCols: 5,
  summaryPad: { v: 14, h: 16 },
  summaryValueFs: sizes.fs.headline,
  heroIcon: { size: 72, radius: 22, glyph: 34 },
  twoCols: true,
  overviewRow: true,
  dayFs: sizes.fs.body,
  smallFs: sizes.fs.label,
};

const medium: ChargingLayout = { ...wide, summaryCols: 3, overviewRow: false };

/** 768 and below: a session's facts go under its energy. */
const stacked: ChargingLayout = {
  ...medium,
  wide: false,
  cardPad: { top: 16, end: 8, bottom: 16, start: 16 },
  colGap: 12,
  twoCols: false,
};

const small: ChargingLayout = {
  ...stacked,
  summaryCols: 2,
  summaryPad: { v: 12, h: 14 },
  summaryValueFs: 20,
};

export function useChargingLayout(): ChargingLayout {
  const width = usePageWidth();
  if (width >= 1024) return wide;
  if (width > 768) return medium;
  return width >= 600 ? stacked : small;
}
