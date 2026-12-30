'worklet';
// Everything the strip remembers between two pictures. In the car it lives on the thread that draws.
import type { StripModel } from './model';
import { SPAN_MIN, type Cluster, type Spring } from './physics';

/** The car's offset from UTC, by the time each one starts. */
export interface Offsets {
  from: number[];
  ms: number[];
}

export type StripEvent =
  | 'scrubstart'
  | 'scrub'
  | 'scrubend'
  | 'tap'
  | 'live'
  | 'span'
  | 'range'
  | 'spoken';
export type Emit = (event: StripEvent, a?: number, b?: number) => void;

export interface Finger {
  id: number;
  x: number;
  y: number;
}

/** What moves the middle: nothing, a glide to a place, a throw, the way back from past the end. */
type Moving = '' | 'glide' | 'throw' | 'back';

export function createStrip(emit: Emit, calm: boolean, span: number) {
  const spring = (): Spring => ({ x: 0, v: 0, target: 0, omega: 1, zeta: 1 });
  const now = Date.now();
  return {
    emit,
    /** Less motion was asked for. */
    calm,
    width: 0,
    span,
    /** Pixels per ms. */
    ppm: 0,
    /** The time under the line, and where it would be without the pull back at the ends. */
    centre: now,
    raw: now,

    model: null as StripModel | null,
    /** performance.now() when the model came. */
    modelAt: 0,
    offsets: { from: [-Infinity], ms: [0] } as Offsets,

    /** The marks the filter lets through, by their place in the model. */
    kinds: null as number[] | null,
    alertsOnly: false,
    shown: [] as number[],
    shownTimes: [] as number[],
    shownAlerts: [] as number[],
    clusters: [] as Cluster[],
    clusterPpm: 0,
    popUntil: 0,
    /** Where a throw likes to stop: marks and moments. */
    snaps: [] as number[],
    snapLabels: [] as string[],

    playAt: NaN,
    playFrom: 0,
    playing: false,
    speed: 1,
    /** Taken back bit by bit when the player's word differs a little from what is shown. */
    slip: 0,
    slipAt: 0,
    /** After a drag the strip stays put until the player has got there. */
    holdAt: NaN,
    holdUntil: 0,

    fingers: [] as Finger[],
    pressed: false,
    dragging: false,
    pinching: false,
    scrubbing: false,
    tapOff: false,
    downX: 0,
    downY: 0,
    grabX: 0,
    grabAt: 0,
    samples: [] as number[][],
    pinchWidth: 1,
    pinchSpan: SPAN_MIN,
    pinchAt: 0,
    /** How far a gesture may go: where it began, when that was already past the end. */
    least: Infinity,
    most: -Infinity,
    /** A wheel or key press counts as one drag until this time; 0: none. */
    wheelUntil: 0,
    keyUntil: 0,

    moving: '' as Moving,
    slide: spring(),
    zooming: false,
    /** The zoom was the user's, by a tap on a group. */
    zoomAsked: false,
    zoom: spring(),
    zoomX: NaN,
    zoomAt: NaN,
    throwLabel: '',
    throwAt: NaN,

    /** 0 to 1: the time's label grows under the finger. */
    grown: 0,
    pillWidth: 0,
    pillWanted: 0,
    currentLabel: '',

    /** The last picture fades out since then; 0: it doesn't. */
    fadeFrom: 0,
    fadeAsked: false,

    frameAt: 0,
    scrubSent: NaN,
    rangeStale: true,
    rangeFrom: NaN,
    rangeTo: NaN,
    spokenAt: 0,
    spoken: NaN,
  };
}
export type Strip = ReturnType<typeof createStrip>;

export function busy(s: Strip): boolean {
  return (
    s.pressed ||
    s.pinching ||
    s.wheelUntil > 0 ||
    s.keyUntil > 0 ||
    s.moving !== ''
  );
}

/** Now by the car's clock, for ten minutes after its last word. */
export function nowOf(s: Strip, at: number): number {
  const m = s.model!;
  return m.now + Math.max(0, Math.min(at - s.modelAt, 600000));
}

export function topOf(s: Strip, at: number): number {
  const m = s.model;
  if (!m) return Infinity;
  return Math.max(m.lo, m.toNow ? nowOf(s, at) : m.maxMs);
}

export function offsetAt(o: Offsets, t: number): number {
  let i = o.from.length - 1;
  while (i > 0 && o.from[i] > t) i--;
  return o.ms[i];
}
