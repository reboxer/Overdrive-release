'worklet';
// Draws the strip: hours, what was recorded and why not, marks, and the line with its time.
import { SHORTEST } from './input';
import {
  EDGE,
  GRID,
  HEIGHT,
  HOURS_Y,
  LINE,
  MARK_Y,
  TICKS,
  TOP,
  TRACK,
} from './layout';
import { placeOf, POP, regroup, timeAt, touched } from './motion';
import { STRIPES, type Colours, type Painter } from './paint';
import { clamp, lowerBound, MINUTE, pairAfter, rulerStep } from './physics';
import { nowOf, offsetAt, type Strip } from './state';

const HOUR_CLEAR = 58;
const GAP_TEXT = 90;
const DRIVE_TEXT = 64;
const SEAM_ROOM = 14;
/** A capital's half height, as part of the text's size. */
const CAP = 0.355;

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** 14:05 or 14:05:09 of a time already moved by its offset. */
function clock(local: number, seconds: boolean): string {
  const s = Math.floor(local / 1000);
  const day = ((s % 86400) + 86400) % 86400;
  const text = `${pad(Math.floor(day / 3600))}:${pad(
    Math.floor(day / 60) % 60,
  )}`;
  return seconds ? `${text}:${pad(day % 60)}` : text;
}

/** The time t as the strip shows it. */
export function clockOf(s: Strip, t: number): string {
  return clock(t + offsetAt(s.offsets, t), true);
}

function drawHours(s: Strip, p: Painter, c: Colours): void {
  const [step, minor] = rulerStep(s.ppm * MINUTE);
  const every = minor * MINUTE;
  const from = timeAt(s, -EDGE);
  const to = timeAt(s, s.width + EDGE);
  const o = s.offsets;
  for (let i = 0; i < o.from.length; i++) {
    // Each stretch with its own offset: the clocks may change in between.
    const a = Math.max(from, o.from[i]);
    const b = Math.min(to, i + 1 < o.from.length ? o.from[i + 1] - 1 : to);
    const last = Math.floor((b + o.ms[i]) / every);
    for (let k = Math.ceil((a + o.ms[i]) / every); k <= last; k++) {
      const local = k * every;
      const x = placeOf(s, local - o.ms[i]);
      if (local % (step * MINUTE) !== 0) {
        p.bar(x - 0.5, TICKS.top, 1, TICKS.height, c.tick);
        continue;
      }
      p.bar(x - 0.5, GRID.top, 1, GRID.height, c.grid);
      const text = clock(local, false);
      const clear = s.pillWidth / 2 + p.widthOf(text, 'hour') / 2 + 2;
      if (Math.abs(x - s.width / 2) > Math.max(HOUR_CLEAR, clear))
        p.text(text, x, HOURS_Y, 'hour', c.hour, true);
    }
  }
}

/** Calls draw with the place and width of each stretch in sight; the last one may go on to `open`. */
function eachIn(
  s: Strip,
  pairs: ArrayLike<number>,
  open: number,
  least: number,
  show: (x: number, w: number, i: number) => void,
): void {
  const n = pairs.length / 2;
  const from = timeAt(s, -EDGE);
  const to = timeAt(s, s.width + EDGE);
  let i = pairAfter(pairs, from);
  if (i >= n && n > 0 && open > pairs[2 * n - 1]) i = n - 1;
  for (; i < n && pairs[2 * i] <= to; i++) {
    const end =
      i === n - 1 && open > pairs[2 * i + 1] ? open : pairs[2 * i + 1];
    if (end < from) continue;
    // Far ends are cut: they are out of sight.
    const a = clamp(placeOf(s, pairs[2 * i]), -EDGE, s.width + EDGE);
    const b = clamp(placeOf(s, end), -EDGE, s.width + EDGE);
    const w = Math.max(b - a, least);
    // A short one keeps its middle.
    show(b - a < least ? (a + b - least) / 2 : a, w, i);
  }
}

/** How round a stretch this wide is. */
function corner(w: number): number {
  return w > 12 ? 6 : Math.min(2, w / 2);
}

function drawGaps(s: Strip, p: Painter, c: Colours, now: number): void {
  const m = s.model!;
  const { top, height } = TRACK;
  const period = STRIPES.gap.period * Math.SQRT2;
  const shift = (((-s.centre * s.ppm) % period) + period) % period;
  eachIn(s, m.gaps, m.gapsOpen ? now : NaN, 2, (x, w, i) => {
    p.stripes(x, top, w, height, corner(w), 'gap', shift);
    const a = Math.max(0, x);
    const seen = Math.min(s.width, x + w) - a;
    if (seen <= GAP_TEXT) return;
    const text = m.gapTexts[i].find(t => p.widthOf(t, 'gap') + 12 <= seen);
    if (text)
      p.text(text, a + seen / 2, MARK_Y + 13 * CAP, 'gap', c.gapText, true);
  });
}

function drawFootage(s: Strip, p: Painter, c: Colours): void {
  const m = s.model!;
  const { top, height } = TRACK;
  eachIn(s, m.away, NaN, SHORTEST, (x, w) => {
    p.block(x, top, w, height, corner(w), c.away);
    p.outline(x, top, w, height, corner(w), c.awayEdge, 1.2, true);
  });
  eachIn(s, m.runs, NaN, SHORTEST, (x, w, i) =>
    p.block(x, top, w, height, m.drives[i] ? corner(w) : 2, c.footage),
  );
  if (s.ppm * 2 * MINUTE >= SEAM_ROOM) {
    const to = timeAt(s, s.width);
    let i = lowerBound(m.seams, m.seams.length, timeAt(s, 0));
    for (; i < m.seams.length && m.seams[i] <= to; i++)
      p.bar(placeOf(s, m.seams[i]) - 0.6, top + 5, 1.2, height - 10, c.seam);
  }
  const wide = p.widthOf(m.drive, 'drive');
  eachIn(s, m.runs, NaN, SHORTEST, (x, w, i) => {
    if (!m.drives[i]) return;
    const a = Math.max(0, x);
    const seen = Math.min(s.width, x + w) - a;
    if (seen > DRIVE_TEXT && wide + 16 <= seen)
      p.text(
        m.drive,
        a + 10,
        top + height / 2 + 13 * CAP,
        'drive',
        c.driveText,
        false,
      );
  });
}

function drawLive(s: Strip, p: Painter, c: Colours, now: number): void {
  const m = s.model!;
  const { top, height } = TRACK;
  const period = STRIPES.live.period * Math.SQRT2;
  const shift = (((-s.centre * s.ppm) % period) + period) % period;
  eachIn(s, m.live, now, SHORTEST, (x, w) =>
    p.stripes(x, top, w, height, corner(w), 'live', shift),
  );
  const x = placeOf(s, now);
  if (m.toNow && x > -6 && x < s.width + 6)
    p.block(x - 4.5, top + height / 2 - 4.5, 9, 9, 4.5, c.now);
}

/** The group under the line, drawn larger while a finger moves the strip. */
function currentOf(s: Strip): number {
  let best = 9;
  let at = -1;
  const from = timeAt(s, s.width / 2 - 9);
  const { clusters } = s;
  for (let i = 0; i < clusters.length; i++) {
    if (clusters[i].t < from) continue;
    const off = Math.abs(placeOf(s, clusters[i].t) - s.width / 2);
    if (off >= best) break;
    best = off;
    at = i;
  }
  return at;
}

function drawMarks(s: Strip, p: Painter, c: Colours, at: number): void {
  const m = s.model!;
  const current = currentOf(s);
  const y = MARK_Y;
  s.clusters.forEach((group, i) => {
    const x = placeOf(s, group.t);
    if (x < -30 || x > s.width + 30) return;
    const age = clamp((at - group.born) / POP, 0, 1);
    const shown = 1 - (1 - age) ** 3;
    const size = s.calm ? 1 : 0.6 + 0.4 * shown;
    const r = (i === current && touched(s) ? 14 : 12) * size;
    const ink = group.alert ? c.iconAlert : c.icon;
    const text = group.count > 1 ? String(group.count) : '';
    const half = text ? Math.max(r, p.widthOf(text, 'count') / 2 + 6) : r;
    p.alpha(shown);
    p.block(
      x - half,
      y - r,
      2 * half,
      2 * r,
      r,
      group.alert ? c.markAlert : c.mark,
    );
    if (i === current || group.alert)
      p.outline(
        x - half,
        y - r,
        2 * half,
        2 * r,
        r,
        i === current ? c.accent : c.alert,
        i === current ? 2 : 1.4,
        false,
      );
    if (text) p.text(text, x, y + 13 * CAP, 'count', ink, true);
    else p.icon(m.markKinds[s.shown[group.first]], x, y, 15 * size, ink);
  });
  p.alpha(1);
  s.currentLabel =
    current < 0 ? '' : m.markLabels[s.shown[s.clusters[current].first]];
}

/** What the line is over, or where a throw will stop: said while the strip is moved by hand. */
function labelOf(s: Strip): string {
  if (!touched(s)) return '';
  if (s.currentLabel) return s.currentLabel;
  const near = Math.abs(placeOf(s, s.throwAt) - s.width / 2) < 9;
  return s.throwLabel && near ? s.throwLabel : '';
}

function drawTime(s: Strip, p: Painter, c: Colours): void {
  const middle = s.width / 2;
  p.bar(middle - 2.5, LINE.top, 5, LINE.height, c.lineEdge);
  p.bar(middle - 1, LINE.top, 2, LINE.height, c.line);
  const time = clockOf(s, s.centre);
  const label = labelOf(s);
  const big = s.grown > 0.5;
  const font = big ? 'timeBig' : 'time';
  const room = big ? 34 : 28;
  let text = label ? `${time} · ${label}` : time;
  if (p.widthOf(text, font) + room > s.width - 2 * EDGE) text = time;
  s.pillWanted = Math.max(p.widthOf(text, font) + room, big ? 116 : 96);
  if (!s.pillWidth) s.pillWidth = s.pillWanted;
  const height = 28 + 4 * s.grown;
  const top = TOP - 6 - 2 * s.grown;
  p.block(
    middle - s.pillWidth / 2,
    top,
    s.pillWidth,
    height,
    height / 2,
    c.accent,
  );
  const foot = top + height / 2 + (big ? 16 : 15) * CAP;
  p.text(text, middle, foot, font, c.onAccent, true);
}

export function draw(s: Strip, p: Painter, c: Colours, at: number): void {
  if (s.width < 2) return;
  regroup(s, at);
  drawHours(s, p, c);
  if (s.model) {
    const now = nowOf(s, at);
    const { top, height } = TRACK;
    const m = s.model;
    eachIn(s, m.armed, m.armedOpen ? now : NaN, 2, (x, w) =>
      p.block(x, top, w, height, corner(w), c.armed),
    );
    drawGaps(s, p, c, now);
    drawFootage(s, p, c);
    drawLive(s, p, c, now);
    drawMarks(s, p, c, at);
  }
  p.edges(s.width, HEIGHT, EDGE);
  drawTime(s, p, c);
}
