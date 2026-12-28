// Car: the in-app web pages' sizes (the :root[data-android-embed="1"] rules), in dp.
import type { Sizes } from './sizeTypes';

export const sizes: Sizes = {
  pagePadH: 24,
  tabs: { height: 64, tabHeight: 54, font: 16, padH: 22, marginTop: 12 },
  hero: {
    icon: 72,
    iconRadius: 22,
    glyph: 34,
    title: 24,
    titleLine: 28,
    desc: 14,
    descLine: 20,
    descInline: false,
    marginTop: 16,
  },
  fs: { caption: 13, label: 14, body: 16, title: 19, headline: 24 },
  button: { height: 56 },
  card: { marginTop: 20 },
};
