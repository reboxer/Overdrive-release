// Browser: the web pages' own sizes, in CSS px.
import type { Sizes } from './sizeTypes';

export const sizes: Sizes = {
  pagePadH: 24,
  tabs: { height: 48, tabHeight: 40, font: 13, padH: 16, marginTop: 16 },
  hero: {
    icon: 60,
    iconRadius: 20,
    glyph: 30,
    title: 22,
    titleLine: 26.4,
    desc: 13,
    descLine: 18.85,
    descInline: true,
    marginTop: 16,
  },
  fs: { caption: 12, label: 13, body: 15, title: 17, headline: 22 },
  button: { height: 48 },
  card: { marginTop: 20 },
};
