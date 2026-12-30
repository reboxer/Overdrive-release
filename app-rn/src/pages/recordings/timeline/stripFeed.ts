// Gives the strip what it draws: the days that were read, in this language, and the filter.
import { FILTERS } from './moments';
import type { Session } from './session';
import { buildModel, KINDS, withTexts } from './strip/model';
import type { StripControl } from './strip/stripTypes';
import { DAY, HOUR } from './zone';

export class StripFeed {
  /** The clock changes in what is drawn, worked out once. */
  offsets: {
    key: string;
    value: Parameters<StripControl['setModel']>[1];
  } | null = null;

  constructor(private s: Session) {}

  model() {
    const now = this.s.now();
    return buildModel({
      ...this.s.data,
      now,
      minMs: Math.min(this.s.reader.minMs, now - HOUR),
      maxMs: now,
      moments: this.s.all,
    });
  }

  send(sameMarks: boolean) {
    if (!this.s.strip || !this.s.view.day) return;
    const m = this.model();
    const key = `${this.s.zone.tz}|${m.lo}|${this.s.reader.today()}`;
    if (this.offsets?.key !== key)
      this.offsets = { key, value: this.s.zone.offsets(m.lo, m.now + DAY) };
    this.s.strip.setModel(withTexts(m), this.offsets.value, sameMarks);
  }

  filter() {
    const { kinds, alertsOnly } = FILTERS[this.s.view.filter];
    this.s.strip?.setFilter(
      kinds && kinds.map(k => KINDS.indexOf(k)),
      alertsOnly,
    );
  }
}
