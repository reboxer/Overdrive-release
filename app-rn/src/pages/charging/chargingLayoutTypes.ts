import type { FilterLayout } from '@components/calendar/period';

/** Charging sizes that change with the platform and, in the browser, the window width. */
export interface ChargingLayout extends FilterLayout {
  /** One row per card: the charge, its numbers, then the actions. */
  wide: boolean;
  cardMinHeight: number;
  cardPad: { top: number; end: number; bottom: number; start: number };
  colGap: number;
  iconGap: number;
  metricValueFs: number;
  /** The chevron and delete column. */
  actionWidth: number;
  /** Location and sort. */
  chipHeight: number;
  /** Summary tiles per row. */
  summaryCols: 5 | 3 | 2;
  summaryPad: { v: number; h: number };
  summaryValueFs: number;
  heroIcon: { size: number; radius: number; glyph: number };
  /** Charts and tables side by side. */
  twoCols: boolean;
  /** Time, battery and place in one row on the detail page. */
  overviewRow: boolean;
  dayFs: number;
  /** Labels, chips. */
  smallFs: number;
}
