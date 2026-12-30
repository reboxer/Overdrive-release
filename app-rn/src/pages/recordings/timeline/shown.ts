// Works out what the page shows from the playhead and the days that were read.
import { tr } from '@i18n/useT';
import { chipAt } from './chip';
import { passes, type Moment } from './moments';
import type { Session } from './session';
import { dayText } from './zone';

/** The page's text follows this often. */
const TICK = 250;

export class Shown {
  /** The moments last listed, and what for. */
  list: { day: string; moments: Moment[] } | null = null;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private s: Session) {}

  close() {
    clearTimeout(this.timer);
  }

  showSoon() {
    this.timer ??= setTimeout(() => this.show(), TICK);
  }

  show() {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.s.ready) return;
    const { t } = this.s;
    const { filter, day: before, chip: old } = this.s.view;
    const day = this.s.zone.dayKey(t);
    const today = this.s.reader.today();
    const d = this.s.reader.store.days.get(day);
    if (this.list?.day !== day)
      this.list = {
        day,
        moments: this.s.all.filter(m => m.day === day && passes(m, filter)),
      };
    const chip = chipAt(this.s.data, t);
    const live = day === today && this.s.data.live.length > 0;
    const { near, date } = dayText(day, today);
    this.s.set({
      day,
      today,
      moments: this.list.moments,
      moment: this.momentAt(t)?.id ?? null,
      chip:
        chip && old?.text === chip.text && old.kind === chip.kind ? old : chip,
      loading: !d?.data && d?.status !== 'error',
      offline: this.s.reader.store.offline,
      empty:
        d?.data && !d.data.segments.length && !live
          ? tr('tlview.emptyDay', { day: near ?? date })
          : null,
    });
    if (day === before) return;
    this.s.reader.want();
    if (!before) this.s.feed.send(false);
  }

  private momentAt(t: number): Moment | null {
    let best: Moment | null = null;
    for (const m of this.list?.moments ?? []) {
      if (m.id === this.s.events.clip) return m;
      if (m.end === null || t < m.start || t >= m.end) continue;
      if (!best || m.start > best.start) best = m;
    }
    return best;
  }
}
