/** Parking list sizes that change with the platform and, in the browser, the window width. */
export interface ParkingLayout {
  /** The readings sit beside the duration and place, and the open session's picture beside its text. */
  wide: boolean;
  /** Phones: the open session's picture goes under its readings. */
  phone: boolean;
  metricCols: number;
  metricColGap: number;
  iconGap: number;
  metricFs: number;
  cardMinHeight: number;
  cardPad: { top: number; end: number; bottom: number; start: number };
  colGap: number;
  actionWidth: number;
  chipHeight: number;
  /** Small print: chips, labels, tags. */
  smallFs: number;
  /** Day headers, places and other secondary lines. */
  subFs: number;
  heroPad: number;
  heroGap: number;
  heroIcon: { size: number; radius: number; glyph: number };
  heroValueFs: number;
  filter: { height: number; padH: number; checkGap: number; font: number };
}
