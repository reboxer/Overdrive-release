// What a screen reader hears of the strip: its time, and the moment close by.
import { useState } from 'react';
import { tr } from '@i18n/useT';
import { nearest } from './physics';
import type { StripModel } from './model';

export interface Spoken {
  /** Seconds since the strip's first one. */
  now: number;
  max: number;
  text: string;
}

const NEAR = 5 * 60000;

export function useSpoken() {
  const [spoken, setSpoken] = useState<Spoken>({ now: 0, max: 0, text: '' });
  const say = (m: StripModel | null, t: number, top: number, time: string) => {
    if (!m) return;
    const i = nearest(m.momentTimes, m.momentTimes.length, t);
    const close = i >= 0 && Math.abs(m.momentTimes[i] - t) <= NEAR;
    setSpoken({
      now: Math.max(0, Math.round((t - m.lo) / 1000)),
      max: Math.max(0, Math.round((top - m.lo) / 1000)),
      text: close
        ? tr('tlview.ariaStripNearest', { time, moment: m.momentLabels[i] })
        : tr('tlview.ariaStrip', { time }),
    });
  };
  return [spoken, say] as const;
}
