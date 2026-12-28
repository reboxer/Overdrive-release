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
  /** Revamp hero card: icon tile, title and description. */
  hero: {
    icon: number;
    iconRadius: number;
    glyph: number;
    title: number;
    titleLine: number;
    desc: number;
    descLine: number;
    /** The browser sets the description beside the title instead of under it. */
    descInline: boolean;
    marginTop: number;
  };
  button: { height: number };
  /** Type scale (design-tokens.css --fs-*; the car raises each step). */
  fs: {
    caption: number;
    label: number;
    body: number;
    title: number;
    headline: number;
  };
  card: { marginTop: number };
}
