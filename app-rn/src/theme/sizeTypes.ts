/** Sizes that differ between the car (touch, arm's length) and the browser. */
export interface Sizes {
  /** Gap between the page edge and its content. */
  pagePadH: number;
  /** Segmented tab bar at the top of tabbed pages. */
  tabs: {
    height: number;
    tabHeight: number;
    font: number;
    padH: number;
    marginTop: number;
  };
  /** A page's status card. */
  hero: {
    icon: number;
    iconRadius: number;
    glyph: number;
    marginTop: number;
  };
  button: { height: number; font: number };
  /** Type scale (design-tokens.css --fs-*; the car raises each step). */
  fs: {
    caption: number;
    label: number;
    body: number;
    title: number;
    headline: number;
  };
  /** Text fields. The first three: with the label inside, whose middle is at labelAt. */
  field: { height: number; textTop: number; labelAt: number; font: number };
  select: { height: number; font: number };
  card: { marginTop: number };
}
