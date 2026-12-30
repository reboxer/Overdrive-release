// Browser: choosing several clips. They can be on other pages than the one shown, so the clips themselves are kept.
import { useRef, useState } from 'react';
import type { Clip, Query } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { keyOf } from '@lib/clip';
import { showToast } from '@platform/toast';
import { MOST_EVENTS } from '../removeEvents';
import { readAll } from './readAll';

type Picked = Map<string, Clip>;

export function useSelection(query: Query, grouped: boolean) {
  /** Null while nothing is being chosen. */
  const [picked, setPicked] = useState<Picked | null>(null);
  const [reading, setReading] = useState(false);
  /** Deleting: how many are gone. */
  const [gone, setGone] = useState<number | null>(null);
  /** Another choice was made since: what is still going on no longer counts. */
  const turn = useRef(0);
  const most = grouped ? MOST_EVENTS : Infinity;

  const set = (next: Picked | null) => {
    turn.current++;
    setReading(false);
    setPicked(next);
  };
  const full = () =>
    showToast(tr('events.select_limit', { max: MOST_EVENTS }), 'info');
  const add = (clips: Clip[]) => {
    const next = new Map(picked);
    for (const c of clips) {
      if (!next.has(keyOf(c)) && next.size >= most) {
        full();
        break;
      }
      next.set(keyOf(c), c);
    }
    set(next);
  };
  return {
    picked,
    reading,
    gone,
    setGone,
    clips: picked ? [...picked.values()] : [],
    stop: () => {
      set(null);
      setGone(null);
    },
    toggleMode: () => set(picked ? null : new Map()),
    clear: () => set(new Map()),
    add,
    toggle: (clip: Clip) => {
      const next = new Map(picked);
      if (next.delete(keyOf(clip))) set(next);
      else add([clip]);
    },
    /** Everything the filters find, on every page. */
    addAll: async () => {
      const mine = ++turn.current;
      setReading(true);
      const all = await readAll(query, most).catch(() => null);
      if (turn.current !== mine) return;
      setReading(false);
      if (all) add(all.clips);
      else showToast(tr('events.select_all_matching_failed'), 'error');
    },
  };
}

export type Selection = ReturnType<typeof useSelection>;
