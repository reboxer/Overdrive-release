// Browser: the widgets saved on the car.
import { create } from 'zustand';
import { getOwn, showOwn, type OwnWidget, type Reply } from './customWidgets';
import { showToast } from '@platform/toast';
import { MAX_BYTES } from './engine/checks';
import { say } from './text';

interface Mine {
  list: OwnWidget[];
  state: 'loading' | 'ready' | 'failed';
  limits: { maxWidgets: number; maxBytes: number };
}
export const useMine = create<Mine>()(() => ({
  list: [],
  state: 'loading',
  limits: { maxWidgets: 32, maxBytes: MAX_BYTES },
}));
const { getState: get, setState: set } = useMine;

export const nameOf = (w: OwnWidget) => w.doc.name || say('untitled');
/** It has its own copy in the community. */
export const isShared = (w: OwnWidget) =>
  !!w.communityId && w.source !== 'community';

export async function loadMine(): Promise<void> {
  const r = await getOwn();
  if (!r.ok || !Array.isArray(r.data.widgets)) return set({ state: 'failed' });
  const { maxWidgets, maxBytes } = r.data.limits ?? {};
  set({
    list: r.data.widgets
      .filter(w => typeof w?.id === 'string' && Array.isArray(w.doc?.layers))
      .sort((a, b) => (b.updatedMs ?? 0) - (a.updatedMs ?? 0)),
    state: 'ready',
    limits: {
      maxWidgets: maxWidgets || 32,
      maxBytes: maxBytes || MAX_BYTES,
    },
  });
}

/** Why the car refused a change, in plain words. */
export function carWords(r: Reply<object>, otherwise: string): string {
  const { maxWidgets, maxBytes } = get().limits;
  if (r.status === 0) return say('err_offline');
  // Saved, but not finished: the car says what to do.
  if (r.status === 503 && r.error) return r.error;
  if (r.status === 413)
    return say('err_too_big', { n: Math.round(maxBytes / 1024) });
  if (r.status === 401 || r.status === 403) return say('err_auth');
  if (r.error) return say('err_car_said', { msg: r.error });
  if (r.status === 409) return say('err_full', { n: maxWidgets });
  return say(otherwise);
}

export async function setShown(w: OwnWidget, shown: boolean): Promise<void> {
  const mark = (on?: boolean) =>
    set(s => ({
      list: s.list.map(x => (x.id === w.id ? { ...x, shown: on } : x)),
    }));
  mark(shown);
  const r = await showOwn(w.id, shown);
  if (!r.ok) mark(w.shown);
  showToast(
    r.ok
      ? say(shown ? 'shown_on' : 'shown_off', { name: nameOf(w) })
      : carWords(r, 'show_failed'),
    r.ok ? 'success' : 'error',
  );
}
