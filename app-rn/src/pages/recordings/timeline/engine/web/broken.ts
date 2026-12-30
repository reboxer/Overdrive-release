// Clips that can't play here: says so for a moment, then goes on to the next.
import { clipKey, nextStart, type Clip } from './footage';
import type { Player } from './player';

/** So long it says so before the next one. */
const SHOWN_FOR = 3000;

export class Broken {
  /** One is on screen; next: where it goes on. */
  now: { next: number | null } | null = null;
  timer?: ReturnType<typeof setTimeout>;
  /** One after the other. */
  count = 0;

  constructor(private p: Player) {}

  found(key: string, codec: boolean) {
    if (this.p.headers.broken.has(key)) return;
    this.p.headers.broken.set(key, codec);
    // Under the playhead, often before it got there.
    queueMicrotask(() => {
      const { item } = this.p.stream;
      if (this.p.gone || this.now || item?.key !== key) return;
      this.show(this.p.byId.get(item.id) ?? null, null);
    });
  }

  show(clip: Clip | null, next: number | null) {
    this.p.el.video.pause();
    this.p.hold = null;
    const codec = !clip || this.p.headers.broken.get(clipKey(clip)) !== false;
    const after = clip ? Math.max(this.p.t, clip.end) : this.p.t;
    const to = next ?? nextStart(this.p.clips, after, this.p.headers.broken);
    this.now = { next: to };
    if (clip && this.p.t < clip.start) this.p.t = clip.start;
    if (clip) this.p.on.onBroken({ clip, codec });
    this.p.emit({
      type: 'error',
      code: codec ? 'unsupported' : 'media',
      id: clip ? String(clip.id) : null,
    });
    this.p.freeze.drop();
    clearTimeout(this.timer);
    // Not through a whole day of them.
    if (this.p.wants && this.p.continueNext && to !== null && !this.count++)
      this.timer = setTimeout(() => this.pass(), SHOWN_FOR);
    else this.p.wants = false;
    this.p.update(true);
  }

  clear() {
    clearTimeout(this.timer);
    if (this.now) this.p.on.onBroken(null);
    this.now = null;
  }

  pass() {
    const next = this.now?.next ?? null;
    this.clear();
    if (next === null) {
      this.p.wants = false;
      this.p.ended = true;
      return this.p.update();
    }
    // What hls.js met there may have stopped it.
    this.p.route.span = null;
    this.p.t = next;
    this.p.route.show(next);
  }
}
