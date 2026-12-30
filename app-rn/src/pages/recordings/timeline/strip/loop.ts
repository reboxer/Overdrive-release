'worklet';
// One picture of the strip: moves it on, draws it and tells the page. Returns when the next one is due, in ms.
import { draw } from './draw';
import { HEIGHT } from './layout';
import { advance, FADE, nextIn, report } from './motion';
import type { Colours, Painter } from './paint';
import type { Strip } from './state';

export function showFrame(
  s: Strip,
  painter: Painter,
  colours: Colours,
  height: number,
  at: number,
): number {
  const more = advance(s, at);
  if (s.fadeAsked) {
    painter.keep();
    s.fadeAsked = false;
    s.fadeFrom = at;
  }
  painter.begin(height / HEIGHT);
  draw(s, painter, colours, at);
  const faded = s.fadeFrom ? (at - s.fadeFrom) / FADE : 1;
  if (faded < 1) painter.old(1 - faded);
  else s.fadeFrom = 0;
  painter.end();
  const wait = nextIn(s, at, more);
  report(s, at, wait > 0);
  return wait;
}
