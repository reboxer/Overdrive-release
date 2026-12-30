// Waits for the clip being recorded to be saved, to play on into it.
import { SEAM } from '../../gapText';
import { MIN } from '../../zone';
import { clipKey, type Clip } from './footage';

/** So long a clip may take to be saved. */
const LONGEST = 20 * MIN;

export class Tail {
  /** The clip over t (inside), or the first after it. */
  private waits: { t: number; inside: boolean } | null = null;
  private timer?: ReturnType<typeof setTimeout>;
  private tried = new Set<string>();

  constructor(private onDropped: () => void) {}

  wait(t: number, inside: boolean) {
    this.stop();
    this.waits = { t, inside };
    this.timer = setTimeout(() => {
      this.waits = null;
      this.onDropped();
    }, LONGEST);
  }

  stop() {
    this.waits = null;
    clearTimeout(this.timer);
  }

  /** It plays: what failed before may be tried again. */
  arrived() {
    this.stop();
    this.tried.clear();
  }

  /** Where to play on, once there is something. goOn: also after a gap. */
  next(
    clips: Clip[],
    broken: ReadonlyMap<string, boolean>,
    goOn: boolean,
  ): number | null {
    if (!this.waits) return null;
    const { t, inside } = this.waits;
    const playing = clips.filter(s => !broken.has(clipKey(s)));
    const next =
      (inside && playing.find(s => s.start <= t && s.end > t)) ||
      playing.find(
        s =>
          s.start >= t - SEAM &&
          s.end > t &&
          (inside || !this.tried.has(String(s.id))),
      );
    if (!next || (next.start - t > SEAM && !goOn)) return null;
    // One that fails isn't tried again.
    this.tried.add(String(next.id));
    this.wait(t, false);
    return Math.max(t, next.start);
  }
}
