// Browser: the web pages' own sizes, in CSS px.
import type { Sizes } from './sizeTypes';

export const sizes: Sizes = {
  pagePadH: 24,
  tabs: { height: 48, tabHeight: 40, font: 13, padH: 16, marginTop: 16 },
  hero: {
    icon: 60,
    iconRadius: 20,
    glyph: 30,
    marginTop: 16,
  },
  fs: { caption: 12, label: 13, body: 15, title: 17, headline: 22 },
  button: { height: 48, font: 14 },
  field: { height: 56, textTop: 22, labelAt: 16, font: 14 },
  select: { height: 44, font: 13 },
  card: { marginTop: 20 },
};
