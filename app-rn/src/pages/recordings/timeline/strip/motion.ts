'worklet';
// How the strip moves: under the finger, thrown, gliding to a place, zooming, and along with the player.
import type { StripModel } from './model';
import {
  clamp,
  cluster,
  OMEGA,
  omegaFor,
  planFling,
  rubber,
  SPAN_MAX,
  SPAN_MIN,
  springStep,
  unrubber,
} from './physics';
import { busy, nowOf, topOf, type Offsets, type Strip } from './state';

const HOLD = 2500;
export const POP = 160;
export const FADE = 150;
const CLUSTER = 26;
const FLICK = 150;
const FASTEST = 9000;

export function lowest(s: Strip): number {
  return Math.min(s.model ? s.model.lo : -Infinity, s.least);
}
export function highest(s: Strip, at: number): number {
  return Math.max(topOf(s, at), s.most);
}

export function placeOf(s: Strip, t: number): number {
  return s.width / 2 + (t - s.centre) * s.ppm;
}
export function timeAt(s: Strip, x: number): number {
  return s.centre + (x - s.width / 2) / s.ppm;
}

function settle(s: Strip, t: number): void {
  s.centre = t;
  s.raw = t;
}

/** Past the ends the strip follows the finger less and less. */
export function pullTo(s: Strip, raw: number, at: number): void {
  const lo = lowest(s);
  const hi = highest(s, at);
  s.raw = raw;
  if (raw < lo) s.centre = lo - rubber((lo - raw) * s.ppm, s.width) / s.ppm;
  else if (raw > hi)
    s.centre = hi + rubber((raw - hi) * s.ppm, s.width) / s.ppm;
  else s.centre = raw;
}

/** Where the finger would have to be for what is shown: grabbing it past the end must not make it jump. */
export function grabbed(s: Strip, at: number): number {
  const lo = lowest(s);
  const hi = highest(s, at);
  const c = s.centre;
  if (c < lo) return lo - unrubber((lo - c) * s.ppm, s.width) / s.ppm;
  if (c > hi) return hi + unrubber((c - hi) * s.ppm, s.width) / s.ppm;
  return c;
}

export function keepInside(s: Strip, at: number): void {
  const t = clamp(s.centre, lowest(s), highest(s, at));
  if (t !== s.centre) settle(s, t);
}

/** Zooms around the time t at x, or around the line without them. */
export function setZoom(s: Strip, span: number, x: number, t: number): void {
  s.span = clamp(span, SPAN_MIN, SPAN_MAX);
  s.ppm = s.width / s.span;
  if (!Number.isNaN(x)) settle(s, t - (x - s.width / 2) / s.ppm);
}

/** The finger holds what is under it now. */
function regrab(s: Strip): void {
  if (!s.dragging || !s.fingers.length) return;
  s.grabX = s.fingers[0].x;
  s.grabAt = s.raw;
}

export function markBounds(s: Strip): void {
  if (s.least !== Infinity) return;
  s.least = s.centre;
  s.most = s.centre;
}

export function beginScrub(s: Strip): void {
  if (s.scrubbing) return;
  s.scrubbing = true;
  s.scrubSent = NaN;
  s.emit('scrubstart');
}

/** Stays at t until the player says it is there. */
export function hold(s: Strip, t: number, at: number): void {
  s.holdAt = t;
  s.holdUntil = at + HOLD;
  s.playAt = t;
  s.playFrom = at;
  s.playing = false;
  s.slip = 0;
}

export function endScrub(s: Strip, at: number): void {
  s.least = Infinity;
  s.most = -Infinity;
  if (!s.scrubbing) return;
  s.scrubbing = false;
  hold(s, s.centre, at);
  s.rangeStale = true;
  s.emit('scrubend', Math.round(s.centre));
}

/** Ends the drag once nothing moves the strip for the user any more. */
export function endIfIdle(s: Strip, at: number): void {
  if (s.scrubbing && !busy(s) && !(s.zooming && s.zoomAsked)) endScrub(s, at);
}

export function stopZoom(s: Strip): void {
  const asked = s.zooming && s.zoomAsked;
  s.zooming = false;
  s.zoomAsked = false;
  if (asked) s.emit('span', s.span);
}

export function stopMoving(s: Strip): void {
  if (s.moving) {
    s.moving = '';
    s.raw = s.centre;
    s.slide.v = 0;
  }
  stopZoom(s);
  s.throwLabel = '';
  s.fadeFrom = 0;
  s.fadeAsked = false;
}

function slideTo(
  s: Strip,
  how: 'glide' | 'throw' | 'back',
  target: number,
  v: number,
  omega: number,
  zeta: number,
): void {
  s.raw = s.centre;
  s.moving = how;
  s.slide = { x: s.centre, v, target, omega, zeta };
}

/** Straight there, the old picture fading out. */
function cutTo(s: Strip, t: number): void {
  s.fadeAsked = true;
  settle(s, t);
}

/** The finger left at v px/s: thrown, pulled back from past the end, or left where it is. */
export function letGo(s: Strip, v: number, at: number): void {
  s.pressed = false;
  s.dragging = false;
  s.pinching = false;
  const lo = lowest(s);
  const hi = highest(s, at);
  const c = s.centre;
  if (c < lo || c > hi) {
    const target = c < lo ? lo : hi;
    if (!s.calm) return slideTo(s, 'back', target, 0, OMEGA, 1);
    cutTo(s, target);
  } else if (Math.abs(v) >= FLICK) {
    const speed = -clamp(v, -FASTEST, FASTEST) / s.ppm;
    const plan = planFling(c, speed, s.ppm, lo, hi, s.snaps);
    if (!s.calm) {
      s.throwLabel = plan.snap >= 0 ? s.snapLabels[plan.snap] : '';
      s.throwAt = plan.target;
      return slideTo(s, 'throw', plan.target, speed, plan.omega, plan.zeta);
    }
    cutTo(s, plan.target);
  }
  endScrub(s, at);
}

export function glideTo(s: Strip, t: number, at: number): void {
  if (s.pressed || s.pinching || s.wheelUntil) return;
  if (s.moving === 'throw' || s.moving === 'back') return;
  hold(s, t, at);
  if (s.calm || Math.abs(t - s.centre) * s.ppm > 3 * s.width) {
    s.moving = '';
    cutTo(s, t);
    s.rangeStale = true;
  } else slideTo(s, 'glide', t, s.moving ? s.slide.v : 0, OMEGA, 1);
}

export function zoomTo(
  s: Strip,
  span: number,
  how: { x: number; t: number; asked: boolean; animate: boolean },
  at: number,
): void {
  const target = clamp(span, SPAN_MIN, SPAN_MAX);
  const steps = how.animate && target !== s.span;
  if (!steps || s.calm) {
    s.fadeAsked = s.fadeAsked || steps;
    stopZoom(s);
    setZoom(s, target, how.x, how.t);
    regrab(s);
    if (how.asked) s.emit('span', s.span);
    endIfIdle(s, at);
    s.rangeStale = true;
    return;
  }
  const replaced = s.zooming && s.zoomAsked && !how.asked;
  s.zoom = {
    x: Math.log(s.span),
    v: s.zooming ? s.zoom.v : 0,
    target: Math.log(target),
    omega: OMEGA,
    zeta: 1,
  };
  s.zooming = true;
  s.zoomX = how.x;
  s.zoomAt = how.t;
  s.zoomAsked = how.asked;
  if (replaced) endIfIdle(s, at);
}

/** The player's time, between its reports. */
function followed(s: Strip, at: number): number {
  let t = s.playAt;
  if (s.playing) t += Math.min(at - s.playFrom, 1500) * s.speed;
  if (s.slip) {
    const left = Math.exp(-(at - s.slipAt) / 120);
    if (left < 0.01) s.slip = 0;
    else t += s.slip * left;
  }
  return t;
}

function follows(s: Strip, at: number): boolean {
  return !busy(s) && !Number.isNaN(s.playAt) && !(s.holdUntil > at);
}

export function setPlayback(
  s: Strip,
  t: number,
  playing: boolean,
  speed: number,
  at: number,
): void {
  if (s.holdUntil > at) {
    if (Math.abs(t - s.holdAt) > Math.max(1500 * speed, 30 / s.ppm)) return;
    s.holdUntil = 0;
  }
  const off = (follows(s, at) ? followed(s, at) : s.centre) - t;
  s.playAt = t;
  s.playing = playing;
  s.speed = speed;
  s.playFrom = at;
  // Reports while playing come a little early or late; while paused they are exact.
  s.slip =
    playing &&
    !busy(s) &&
    Math.abs(off) * s.ppm < 60 &&
    Math.abs(off) < 2000 * speed
      ? off
      : 0;
  s.slipAt = at;
}

function pickMarks(s: Strip): void {
  const m = s.model;
  s.shown = [];
  s.shownTimes = [];
  s.shownAlerts = [];
  s.snaps = [];
  s.snapLabels = [];
  s.clusterPpm = 0;
  s.clusters = [];
  if (!m) return;
  for (let i = 0; i < m.markKinds.length; i++) {
    if (s.kinds && !s.kinds.includes(m.markKinds[i])) continue;
    if (s.alertsOnly && !m.markAlerts[i]) continue;
    s.shown.push(i);
    s.shownTimes.push(m.markTimes[i]);
    s.shownAlerts.push(m.markAlerts[i]);
  }
  let a = 0;
  let b = 0;
  const [n, k] = [s.shown.length, m.momentTimes.length];
  while (a < n || b < k) {
    const isMark = b >= k || (a < n && s.shownTimes[a] <= m.momentTimes[b]);
    s.snaps.push(isMark ? s.shownTimes[a] : m.momentTimes[b]);
    s.snapLabels.push(isMark ? m.markLabels[s.shown[a]] : m.momentLabels[b]);
    if (isMark) a++;
    else b++;
  }
}

/** Marks are put together anew for each zoom; groups that changed pop up. */
export function regroup(s: Strip, at: number): void {
  if (s.clusterPpm === s.ppm) return;
  const before = s.clusters;
  const fresh = s.clusterPpm === 0;
  s.clusters = cluster(s.shownTimes, s.shownAlerts, CLUSTER / s.ppm);
  s.clusterPpm = s.ppm;
  if (fresh) return;
  let j = 0;
  for (const c of s.clusters) {
    while (j < before.length && before[j].first < c.first) j++;
    const old = before[j];
    c.born =
      old && old.first === c.first && old.count === c.count ? old.born : at;
    s.popUntil = Math.max(s.popUntil, c.born + POP);
  }
}

export function setFilter(
  s: Strip,
  kinds: number[] | null,
  alertsOnly: boolean,
): void {
  s.kinds = kinds;
  s.alertsOnly = alertsOnly;
  pickMarks(s);
}

export function setModel(
  s: Strip,
  model: StripModel,
  offsets: Offsets,
  /** Same marks and moments as the last one. */
  sameMarks: boolean,
  at: number,
): void {
  s.model = model;
  s.modelAt = at;
  s.offsets = offsets;
  if (!sameMarks) pickMarks(s);
  // A throw that would now land past the end is turned back at it.
  if (s.moving !== 'throw' && s.moving !== 'back') return;
  const target = clamp(s.slide.target, lowest(s), highest(s, at));
  if (target === s.slide.target) return;
  s.slide.target = target;
  s.slide.zeta = 0.8;
  s.slide.omega = omegaFor(target - s.slide.x, s.slide.v, 0.8);
  s.throwLabel = '';
}

export function resize(s: Strip, width: number): void {
  s.width = Math.max(1, width);
  s.ppm = s.width / s.span;
  s.rangeStale = true;
  regrab(s);
}

function stepZoom(s: Strip, dt: number, at: number): void {
  springStep(s.zoom, dt);
  const { x, v, target } = s.zoom;
  const there = Math.abs(x - target) < 2e-4 && Math.abs(v) < 2e-3;
  setZoom(s, Math.exp(there ? target : x), s.zoomX, s.zoomAt);
  regrab(s);
  if (!there) return;
  stopZoom(s);
  endIfIdle(s, at);
}

function stepSlide(s: Strip, dt: number, at: number): void {
  const spring = s.slide;
  springStep(spring, dt);
  const there =
    Math.abs(spring.x - spring.target) * s.ppm < 0.35 &&
    Math.abs(spring.v) * s.ppm < 6;
  pullTo(s, there ? spring.target : spring.x, at);
  if (!there) return;
  s.moving = '';
  s.throwLabel = '';
  endIfIdle(s, at);
}

/** Under a finger, or still moving from it. */
export function touched(s: Strip): boolean {
  return s.pressed || s.pinching || s.moving === 'throw' || s.moving === 'back';
}

/** Moves everything on to this time. True while there is more to come. */
export function advance(s: Strip, at: number): boolean {
  const dt = s.frameAt ? clamp((at - s.frameAt) / 1000, 0, 0.064) : 0.016;
  s.frameAt = at;
  if (s.wheelUntil && at >= s.wheelUntil) {
    s.wheelUntil = 0;
    endIfIdle(s, at);
  }
  if (s.keyUntil && at >= s.keyUntil) {
    s.keyUntil = 0;
    endIfIdle(s, at);
  }
  const before = s.centre;
  let plays = false;
  if (s.zooming) stepZoom(s, dt, at);
  if (s.moving) stepSlide(s, dt, at);
  else if (follows(s, at)) {
    settle(s, followed(s, at));
    plays = true;
  }
  if (s.centre !== before && !plays) s.rangeStale = true;
  const grown = touched(s) ? 1 : 0;
  if (s.calm) {
    s.grown = grown;
    s.pillWidth = s.pillWanted;
  } else {
    const k = 1 - Math.exp(-dt / 0.06);
    s.grown += (grown - s.grown) * k;
    if (Math.abs(grown - s.grown) < 0.01) s.grown = grown;
    s.pillWidth += (s.pillWanted - s.pillWidth) * k;
    if (Math.abs(s.pillWanted - s.pillWidth) < 0.5) s.pillWidth = s.pillWanted;
  }
  return (
    s.zooming ||
    s.moving !== '' ||
    (plays && (s.playing || s.slip !== 0)) ||
    s.grown !== grown
  );
}

/** Tells the page what it needs to know, once the picture is drawn. */
export function report(s: Strip, at: number, resting: boolean): void {
  if (s.scrubbing) {
    const t = Math.round(s.centre);
    if (t !== s.scrubSent) {
      s.scrubSent = t;
      s.emit('scrub', t);
    }
  }
  const second = Math.floor(s.centre / 1000);
  if (second !== s.spoken && at - s.spokenAt >= 1000) {
    s.spoken = second;
    s.spokenAt = at;
    s.emit('spoken', s.centre, topOf(s, at));
  }
  if (!resting || !s.rangeStale || busy(s)) return;
  s.rangeStale = false;
  const from = timeAt(s, 0);
  const to = timeAt(s, s.width);
  if (
    Math.abs(from - s.rangeFrom) * s.ppm < 1 &&
    Math.abs(to - s.rangeTo) * s.ppm < 1
  )
    return;
  s.rangeFrom = from;
  s.rangeTo = to;
  s.emit('range', Math.round(from), Math.round(to));
}

/** When the strip next changes by itself: 0 for the next picture, Infinity for never. */
export function nextIn(s: Strip, at: number, more: boolean): number {
  if (more || s.pillWidth !== s.pillWanted || s.popUntil > at || s.fadeFrom)
    return 0;
  let wait = Infinity;
  if (s.wheelUntil) wait = s.wheelUntil - at;
  if (s.keyUntil) wait = Math.min(wait, s.keyUntil - at);
  if (s.holdUntil > at) wait = Math.min(wait, s.holdUntil - at);
  if (Math.floor(s.centre / 1000) !== s.spoken)
    wait = Math.min(wait, s.spokenAt + 1000 - at);
  if (s.model?.toNow && at - s.modelAt < 600000) {
    const x = placeOf(s, nowOf(s, at));
    if (x > -10 && x < s.width + 10)
      wait = Math.min(wait, clamp(1 / s.ppm, 50, 1000));
  }
  return Math.max(0, wait);
}
