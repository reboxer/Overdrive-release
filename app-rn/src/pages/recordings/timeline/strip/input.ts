'worklet';
// Fingers, the mouse's wheel and keys on the strip. Places are in the strip's own pixels.
import { TRACK, MARK_Y } from './layout';
import {
  beginScrub,
  endIfIdle,
  endScrub,
  glideTo,
  grabbed,
  highest,
  hold,
  keepInside,
  letGo,
  lowest,
  markBounds,
  placeOf,
  pullTo,
  setZoom,
  stopMoving,
  stopZoom,
  timeAt,
  zoomTo,
} from './motion';
import {
  clamp,
  lowerBound,
  nearest,
  pairAfter,
  SPAN_MIN,
  velocity,
} from './physics';
import { nowOf, type Finger, type Strip } from './state';

const SLOP = 6;
/** Short clips are drawn at least this wide. */
export const SHORTEST = 8;

function startPinch(s: Strip): void {
  const [a, b] = s.fingers;
  s.pinching = true;
  s.dragging = false;
  s.tapOff = true;
  s.pinchWidth = Math.max(24, Math.abs(a.x - b.x));
  s.pinchSpan = s.span;
  s.pinchAt = timeAt(s, (a.x + b.x) / 2);
  s.moving = '';
  s.raw = s.centre;
  beginScrub(s);
}

export function fingerDown(s: Strip, finger: Finger, at: number): void {
  if (s.fingers.length >= 2 || s.fingers.some(f => f.id === finger.id)) return;
  s.fingers.push({ ...finger });
  s.wheelUntil = 0;
  s.keyUntil = 0;
  if (s.fingers.length === 2) return startPinch(s);
  stopMoving(s);
  markBounds(s);
  s.raw = grabbed(s, at);
  s.pressed = true;
  s.dragging = false;
  s.tapOff = false;
  s.downX = finger.x;
  s.downY = finger.y;
  s.samples = [[at, finger.x]];
}

export function fingerMove(s: Strip, finger: Finger, at: number): void {
  const held = s.fingers.find(f => f.id === finger.id);
  if (!held) return;
  held.x = finger.x;
  held.y = finger.y;
  if (s.pinching) {
    const [a, b] = s.fingers;
    const before = s.span;
    setZoom(
      s,
      (s.pinchSpan * s.pinchWidth) / Math.max(24, Math.abs(a.x - b.x)),
      (a.x + b.x) / 2,
      s.pinchAt,
    );
    keepInside(s, at);
    if (s.span !== before) s.emit('span', s.span);
    return;
  }
  if (!s.dragging) {
    if (Math.abs(finger.x - s.downX) <= SLOP) {
      if (Math.abs(finger.y - s.downY) > 2 * SLOP) s.tapOff = true;
      return;
    }
    s.dragging = true;
    s.grabX = finger.x;
    s.grabAt = s.raw;
    beginScrub(s);
  }
  pullTo(s, s.grabAt - (finger.x - s.grabX) / s.ppm, at);
  s.samples.push([at, finger.x]);
  if (s.samples.length > 32) s.samples.shift();
}

/** The clip drawn at x: where it begins when it is a short one, else the time there. */
function clipAt(s: Strip, x: number): number {
  const runs = s.model!.runs;
  const t = timeAt(s, x);
  const slop = (SHORTEST / 2 + 4) / s.ppm;
  for (
    let i = pairAfter(runs, t - slop);
    2 * i < runs.length && runs[2 * i] <= t + slop;
    i++
  ) {
    const [start, end] = [runs[2 * i], runs[2 * i + 1]];
    const a = placeOf(s, start);
    const wide = placeOf(s, end) - a;
    if (Math.abs(x - a - wide / 2) > Math.max(wide, SHORTEST) / 2 + 4) continue;
    return wide < SHORTEST ? start : clamp(t, start, end - 500);
  }
  return NaN;
}

function openGroup(s: Strip, i: number, at: number): void {
  const { first, count, t } = s.clusters[i];
  let closest = Infinity;
  for (let k = first + 1; k < first + count; k++) {
    const apart = s.shownTimes[k] - s.shownTimes[k - 1];
    if (apart > 0) closest = Math.min(closest, apart);
  }
  const wanted = closest === Infinity ? SPAN_MIN : (s.width * closest) / 40;
  const span = Math.max(SPAN_MIN, s.span / 8, Math.min(s.span / 2, wanted));
  if (span >= s.span) return;
  markBounds(s);
  beginScrub(s);
  zoomTo(s, span, { x: placeOf(s, t), t, asked: true, animate: true }, at);
}

function tap(s: Strip, x: number, y: number, at: number): void {
  const m = s.model;
  if (!m) return;
  const go = (t: number) => {
    glideTo(s, t, at);
    s.emit('tap', t);
  };
  const onTrack = y >= TRACK.top - 2 && y <= TRACK.top + TRACK.height + 6;
  if (onTrack) {
    const now = nowOf(s, at);
    const t = timeAt(s, x);
    const live = pairAfter(m.live, t);
    const recording =
      m.live.length > 0 &&
      t <= now &&
      t >= m.live[Math.min(2 * live, m.live.length - 2)];
    if ((m.toNow && Math.abs(placeOf(s, now) - x) <= 22) || recording)
      return s.emit('live');
    const clip = clipAt(s, x);
    if (!Number.isNaN(clip)) return go(clip);
  }
  if (y > MARK_Y + 22) return;
  const times = s.clusters.map(c => c.t);
  const i = nearest(times, times.length, timeAt(s, x));
  if (i < 0 || Math.abs(placeOf(s, times[i]) - x) > 22) return;
  if (s.clusters[i].count === 1) go(s.shownTimes[s.clusters[i].first]);
  else openGroup(s, i, at);
}

/** Lost: the system took the finger away; it was no throw and no tap. */
export function fingerUp(
  s: Strip,
  id: number,
  lost: boolean,
  at: number,
): void {
  const held = s.fingers.find(f => f.id === id);
  if (!held) return;
  s.fingers = s.fingers.filter(f => f !== held);
  if (s.pinching) {
    if (!s.fingers.length) return letGo(s, 0, at);
    // The finger that stays drags on.
    s.pinching = false;
    s.dragging = true;
    s.grabX = s.fingers[0].x;
    s.grabAt = s.raw;
    s.samples = [[at, s.grabX]];
    return;
  }
  if (s.dragging) {
    s.samples.push([at, held.x]);
    return letGo(s, lost ? 0 : velocity(s.samples, at), at);
  }
  letGo(s, 0, at);
  if (!lost && !s.tapOff && Math.abs(held.x - s.downX) <= SLOP)
    tap(s, held.x, held.y, at);
}

/** Ways are in pixels; zoom: the wheel turned with Ctrl, or two fingers on a touchpad. */
export function wheel(
  s: Strip,
  way: number,
  zoomBy: number,
  x: number,
  at: number,
): void {
  if (s.fingers.length) return;
  stopMoving(s);
  markBounds(s);
  s.wheelUntil = at + 180;
  beginScrub(s);
  if (zoomBy !== 1) {
    setZoom(s, s.span * zoomBy, x, timeAt(s, x));
    s.emit('span', s.span);
  } else {
    s.raw = s.centre + way / s.ppm;
    s.centre = s.raw;
  }
  keepInside(s, at);
}

export function jump(s: Strip, t: number, at: number): void {
  if (s.fingers.length || Number.isNaN(t)) return;
  stopMoving(s);
  s.centre = clamp(t, s.model ? s.model.lo : t, highest(s, at));
  s.raw = s.centre;
  s.keyUntil = at + 250;
  beginScrub(s);
}

export function toEnd(s: Strip, last: boolean, at: number): void {
  const t = last ? highest(s, at) : lowest(s);
  if (Math.abs(t) !== Infinity) jump(s, t, at);
}

export function stepMoment(s: Strip, on: boolean, at: number): void {
  const m = s.model;
  if (s.fingers.length || !m) return;
  const list = m.momentTimes.length ? m.momentTimes : s.shownTimes;
  const c = s.centre;
  const i = on
    ? lowerBound(list, list.length, c + 500)
    : lowerBound(list, list.length, c - 500) - 1;
  if (i < 0 || i >= list.length) return;
  s.keyUntil = 0;
  stopMoving(s);
  s.centre = list[i];
  s.raw = s.centre;
  if (s.scrubbing) endScrub(s, at);
  hold(s, s.centre, at);
  s.rangeStale = true;
  s.emit('tap', s.centre);
}

export function zoomKey(s: Strip, by: number, at: number): void {
  if (s.pinching) return;
  stopZoom(s);
  setZoom(s, s.span * by, NaN, NaN);
  s.emit('span', s.span);
  s.rangeStale = true;
  endIfIdle(s, at);
}
