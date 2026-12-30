// What the strip is drawn with: the browser's canvas or Skia (painter.web.ts, painter.android.ts). Sizes are in the
// strip's own pixels, y of a text is its foot line.
export type Font = 'hour' | 'gap' | 'drive' | 'count' | 'time' | 'timeBig';

/** Size and weight. */
export const FONTS: Record<Font, [number, '400' | '500' | '600' | '700']> = {
  hour: [14, '500'],
  gap: [13, '400'],
  drive: [13, '600'],
  count: [13, '700'],
  time: [15, '700'],
  timeBig: [16, '700'],
};

/** Slanted stripes: how far apart, and how wide. */
export const STRIPES = {
  gap: { period: 7, width: 2.4 },
  live: { period: 8, width: 3.5 },
};

export interface Colours {
  /** What the strip lies on, which its edges fade into. */
  panel: string;
  hour: string;
  tick: string;
  grid: string;
  armed: string;
  gap: string;
  gapStripe: string;
  gapText: string;
  footage: string;
  seam: string;
  driveText: string;
  away: string;
  awayEdge: string;
  live: string;
  liveStripe: string;
  now: string;
  mark: string;
  markAlert: string;
  icon: string;
  iconAlert: string;
  accent: string;
  onAccent: string;
  alert: string;
  line: string;
  lineEdge: string;
}

export interface Painter {
  /** Starts a new picture, k times the strip's own size. */
  begin(k: number): void;
  end(): void;
  /** Keeps the picture on screen, to let it fade over the new ones. */
  keep(): void;
  old(alpha: number): void;
  widthOf(text: string, font: Font): number;
  bar(x: number, y: number, w: number, h: number, colour: string): void;
  block(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    colour: string,
  ): void;
  outline(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    colour: string,
    width: number,
    dashed: boolean,
  ): void;
  /** Shift moves the stripes along with what is under them. */
  stripes(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    kind: 'gap' | 'live',
    shift: number,
  ): void;
  text(
    text: string,
    x: number,
    y: number,
    font: Font,
    colour: string,
    centred: boolean,
  ): void;
  /** A mark's picture, its middle at x, y. */
  icon(kind: number, x: number, y: number, size: number, colour: string): void;
  /** For all that follows, until it is 1 again. */
  alpha(a: number): void;
  /** Lets both ends go over into the panel. */
  edges(width: number, height: number, edge: number): void;
}
