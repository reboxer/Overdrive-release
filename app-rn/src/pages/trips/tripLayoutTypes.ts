/** Trip list sizes that change with the platform and, in the browser, the window width. */
export interface TripLayout {
  /** One row per card: time and distance, then the metrics, then the actions. */
  wide: boolean;
  primaryWidth: number;
  cardMinHeight: number;
  cardPad: { top: number; end: number; bottom: number; start: number };
  colGap: number;
  capsuleCols: number;
  capsuleColGap: number;
  iconGap: number;
  metricValueFs: number;
  badge: { size: number; radius: number; font: number };
  actionWidth: number;
  deleteSize: number;
  /** Delete stays faint on touch screens; with a mouse it shows on hover. */
  deleteTouch: boolean;
  filter: { height: number; padH: number; checkGap: number; font: number };
  custom: { height: number; padStart: number; padEnd: number };
  /** Period Summary columns; 0 fits as many 100px tiles as the width allows. */
  summaryCols: number;
  summaryPad: { v: number; h: number };
  summaryValueFs: number;
  /** Day headers and the Load More button. */
  dayFs: number;
  moreFs: number;
}
