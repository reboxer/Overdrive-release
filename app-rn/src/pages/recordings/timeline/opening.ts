// Where the timeline opens: at a link, a clip, the place it was left or the newest moment, once those are read.
import type { Segment } from '@api/endpoints/timeline';
import { clamp } from '@lib/values';
import { clipNamed, named, playable, type Named } from './clips';
import { passes } from './moments';
import type { Session, Start } from './session';
import { lastPlace } from './state';
import { DAY, HOUR, MIN, SEC } from './zone';

const OLDEST = 400 * DAY;

export class Opening {
  pending: {
    /** Goes to the newest moment once today is read. */
    newest: boolean;
    day: string | null;
    file: Named | null;
  } = { newest: false, day: null, file: null };

  constructor(private s: Session) {}

  /** The playhead was moved: what was still to be looked for no longer moves it. */
  chosen() {
    this.pending = { newest: false, day: null, file: null };
  }

  /** A day was read: goes to what was waited for there. */
  dayRead(key: string) {
    this.findFile();
    const { pending } = this;
    const today = key === this.s.reader.today();
    if (key === pending.day || (pending.newest && today)) {
      const t = this.bestIn(key);
      if (t !== this.s.t)
        this.s.seek(t, pending.day ? this.s.playback.isPlaying : false);
      this.chosen();
    }
    // This device's clock was wrong: "now" is elsewhere.
    const now = this.s.now() - MIN;
    if (this.pending.newest && Math.abs(this.s.t - now) > HOUR) {
      this.s.t = now;
      this.s.engine?.seek(now);
      this.s.place();
      this.s.reader.want();
    }
  }

  /** A file name is in the car's time, which changed: read it again. */
  zoneChanged() {
    const { file } = this.pending;
    if (file) this.s.t = this.s.zone.toEpoch(...file.time);
  }

  /** Where a link leads, or where it was left; else to the newest moment, once it is known. */
  aim({ at, file }: Start) {
    const now = this.s.now();
    const clip = file ? named(file) : null;
    const last = at || clip ? null : lastPlace();
    this.pending = { newest: !at && !clip && !last, day: null, file: clip };
    const t = at ?? (clip ? this.s.zone.toEpoch(...clip.time) : last);
    this.s.t = clamp(t ?? now - MIN, now - OLDEST, now);
    this.s.reader.include(this.s.t);
  }

  findFile() {
    const f = this.pending.file;
    const d = f && this.s.reader.store.days.get(this.s.zone.dayKey(this.s.t));
    if (!d || d.status === 'loading') return;
    const at = this.s.zone.toEpoch(...f.time);
    this.s.seek(
      clipNamed(f.type, at, d.data?.segments ?? [])?.start ?? at,
      true,
    );
  }

  /** Where a day opens: its last moment, else shortly before its last clip ends. */
  bestIn(key: string): number {
    const { from, to } = this.s.zone.dayRange(key);
    const now = this.s.now();
    const m = this.s.all.find(
      x => x.day === key && passes(x, this.s.view.filter),
    );
    if (m) return Math.min(m.start, now);
    let last: (Segment & { end: number }) | null = null;
    for (const s of this.s.data.segments)
      if (playable(s) && s.start < to && s.end > from)
        if (!last || s.end > last.end) last = s;
    if (last)
      return Math.min(
        now,
        Math.max(last.start, Math.min(last.end, to) - 30 * SEC),
      );
    return now < to ? now - MIN : Math.min(from + 12 * HOUR, now);
  }
}
