// A clip counts as seen once it has played for a moment, at up to twice the speed, on screen.
import { timelineApi } from '@api/endpoints/timeline';
import { clipKey, type Clip } from './footage';

const AFTER = 3000;
const RETRY = 5000;
const TRIES = 5;
/** Not heard from for this long, it had stopped. */
const BREAK = 500;

export class Watched {
  private clip = '';
  private since = 0;
  private last = 0;
  private told = new Set<string>();

  /** Called all the time while it plays. */
  playing(clip: Clip | undefined) {
    const key = clip ? clipKey(clip) : '';
    const now = performance.now();
    if (key !== this.clip || now - this.last > BREAK) this.since = now;
    this.clip = key;
    this.last = now;
    if (!clip || clip.watched || now - this.since < AFTER) return;
    if (this.told.has(key) || document.hidden) return;
    this.told.add(key);
    this.tell(clip, 1);
  }

  private tell(clip: Clip, attempt: number) {
    timelineApi
      .watched(clip)
      .then(r => {
        if (!r.success) throw new Error(r.error);
      })
      .catch(() => {
        if (attempt < TRIES)
          setTimeout(() => this.tell(clip, attempt + 1), RETRY * attempt);
      });
  }
}
