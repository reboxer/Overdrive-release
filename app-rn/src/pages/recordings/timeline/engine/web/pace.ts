// How fast it plays: the chosen speed, fast through quiet driving, and only the key frames where this browser or its
// connection can't keep up.
import type { EngineData } from '../engineTypes';
import { SEC } from '../../zone';

/** Around something that happened it plays at normal speed. */
const PAD = 10 * SEC;
/** Quiet for this long before it goes fast, and back to normal this long ahead. */
const HOLD = 2 * SEC;
const AHEAD = 12 * SEC;
/** What was passed too fast is played again, at most this much. */
const REWIND = 20 * SEC;
export const FAST = 4;
const QUIET_SPEED = 8;
const QUIET = ['normal', 'oemDashcam'];
const MOMENTS = ['sentry', 'proximity', 'replay'];

/** Stops this long, or two shorter ones within half a minute, are too slow. */
const LONG_STALL = 2500;
const SHORT_STALL = 350;
const STALLS_WITHIN = 30 * SEC;
/** The first moments after a move don't count. */
const SETTLED = 1500;

export class Pace {
  speed = 1;
  skipQuiet = false;
  private busy: [from: number, to: number][] = [];
  private quiet = false;
  private quietSince: number | null = null;
  /** From this speed on, only key frames. */
  private slowFrom = Infinity;
  private stalls: number[] = [];
  private stalledAt = 0;
  private runningSince = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private tooSlow: () => void) {}

  choose(speed: number, skipQuiet: boolean) {
    this.speed = speed;
    this.skipQuiet = skipQuiet;
    this.quiet = false;
    this.quietSince = null;
    this.slowFrom = Infinity;
    this.stopped();
  }

  /** Skipping quiet driving, it picks the speed itself. */
  get now() {
    if (this.skipQuiet) return this.quiet ? QUIET_SPEED : 1;
    return this.speed;
  }

  /** How many times as fast the stream itself is; 0: every frame is in it. */
  skim(safari: boolean) {
    const { now } = this;
    return now >= FAST && (safari || now >= this.slowFrom) ? now : 0;
  }

  // ---- quiet driving

  setData({ marks, road, segments }: EngineData) {
    const near = (from: number, to = from): [number, number] => [
      from - PAD,
      Math.max(from, to) + PAD,
    ];
    this.busy = [
      ...marks.flatMap(m => (m.t0 ? [near(m.t0, m.t1)] : [])),
      ...road.map(r => near(r.t)),
      ...segments
        .filter(s => MOMENTS.includes(s.type))
        .map(s => near(s.start, s.end ?? s.start + SEC)),
    ];
  }

  /** Playing at t: where to go on when the speed changes there, else null. */
  step(t: number, type: string | undefined): number | null {
    if (!this.skipQuiet || !type) return null;
    const busy = this.busy.filter(([a, b]) => b >= t && a <= t + AHEAD);
    const calm = QUIET.includes(type) && !busy.length;
    if (this.quiet) {
      if (calm) return null;
      this.quiet = false;
      this.quietSince = null;
      const from = Math.min(t, ...busy.map(([a]) => a));
      return Math.max(from, t - REWIND);
    }
    if (!calm) this.quietSince = null;
    else if (this.quietSince === null || t < this.quietSince)
      this.quietSince = t;
    else if (t - this.quietSince >= HOLD) {
      this.quiet = true;
      return t;
    }
    return null;
  }

  // ---- keeping up

  private get counts() {
    return this.now >= FAST && this.now < this.slowFrom && !document.hidden;
  }

  running() {
    this.resumed();
    this.runningSince ||= performance.now();
  }

  /** Paused, moved or another stream: what came before doesn't count. */
  stopped() {
    clearTimeout(this.timer);
    this.stalledAt = 0;
    this.runningSince = 0;
  }

  stalled() {
    const now = performance.now();
    if (this.stalledAt || !this.counts) return;
    if (!this.runningSince || now - this.runningSince < SETTLED) return;
    this.stalledAt = now;
    this.timer = setTimeout(() => this.slow(), LONG_STALL);
  }

  resumed() {
    clearTimeout(this.timer);
    const now = performance.now();
    const length = this.stalledAt ? now - this.stalledAt : 0;
    this.stalledAt = 0;
    if (length < SHORT_STALL || !this.counts) return;
    this.stalls = [...this.stalls.filter(t => now - t < STALLS_WITHIN), now];
    if (this.stalls.length > 1) this.slow();
  }

  /** Also when the browser refuses the speed. */
  slow() {
    if (this.now >= this.slowFrom) return;
    this.slowFrom = this.now;
    this.stalls = [];
    this.stopped();
    this.tooSlow();
  }
}
