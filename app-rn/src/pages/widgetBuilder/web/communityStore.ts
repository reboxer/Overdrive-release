// Browser: the shared widgets on the page, and what can be done with one.
import { create } from 'zustand';
import {
  browseShared,
  getShared,
  importShared,
  rateShared,
  removeShared,
  reportShared,
  updateShared,
  type Reply,
  type Search,
  type SharedWidget,
} from './customWidgets';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { ensureSaved, openCopy } from './actions';
import { carWords, isShared, loadMine, setShown, useMine } from './mine';
import { say } from './text';

interface Community {
  search: Search;
  items: SharedWidget[];
  next: string | null;
  loading: boolean;
  error: string | null;
}
export const useSharedWidgets = create<Community>()(() => ({
  search: { text: '', sort: 'updated', category: '' },
  items: [],
  next: null,
  loading: false,
  error: null,
}));
const { getState: get, setState: set } = useSharedWidgets;

/** Why the community refused, in plain words. */
export function communityWords(r: Reply<object>, otherwise: string): string {
  if (r.status === 0) return say('err_offline');
  if (r.status === 429) return say('cm_err_slow');
  if (r.error) return r.error;
  if (r.status === 401 || r.status === 403) return say('cm_err_denied');
  return say(otherwise);
}

let turn = 0;

async function load(more: boolean) {
  const mine = ++turn;
  const cursor = more ? get().next : null;
  set({ loading: true, error: null, ...(!more && { items: [], next: null }) });
  const r = await browseShared(get().search, cursor);
  if (mine !== turn) return;
  if (!r.ok)
    return set({ loading: false, error: communityWords(r, 'cm_load_failed') });
  set(s => ({
    loading: false,
    items: [
      ...s.items,
      ...r.items.filter(it => !s.items.some(x => x.id === it.id)),
    ],
    // A page may bring nothing new and still have one after it.
    next: r.next === cursor ? null : r.next,
  }));
}
export const loadFirst = () => load(false);
export const loadMore = () => load(true);
export const retry = () => load(get().next !== null);
export function searchFor(change: Partial<Search>) {
  set(s => ({ search: { ...s.search, ...change } }));
  loadFirst();
}

export async function refresh(id: string): Promise<void> {
  const it = await getShared(id);
  if (it) set(s => ({ items: s.items.map(x => (x.id === id ? it : x)) }));
}
const drop = (id: string) =>
  set(s => ({ items: s.items.filter(x => x.id !== id) }));

export async function addToCar({ id, name }: SharedWidget): Promise<void> {
  const r = await importShared(id);
  if (!r.ok) return showToast(carWords(r, 'cm_add_failed'), 'error');
  refresh(id);
  await loadMine();
  const added = useMine.getState().list.find(w => w.id === r.data.localId);
  if (!added) return showToast(say('cm_added_mine', { name }), 'success');
  const show = await confirm({
    title: say('cm_added_title'),
    message: say('cm_added_body', { name }),
    confirmLabel: say('show_on_car'),
    cancelLabel: say('not_now'),
  });
  if (show) setShown(added, true);
}

export const editCopy = ({ widget, name }: SharedWidget) =>
  widget && openCopy(widget, name);

export async function rate(id: string, stars: number): Promise<boolean> {
  const r = await rateShared(id, stars);
  showToast(
    r.ok ? say('cm_rated', { n: stars }) : communityWords(r, 'cm_rate_failed'),
    r.ok ? 'success' : 'error',
  );
  if (r.ok) refresh(id);
  return r.ok;
}

export async function report(id: string, reason: string): Promise<boolean> {
  const r = await reportShared(id, reason);
  showToast(
    r.ok ? say('cm_reported') : communityWords(r, 'cm_report_failed'),
    r.ok ? 'success' : 'error',
  );
  return r.ok;
}

/** The widget on this car that a shared one comes from. */
export const ownCopy = (id: string) =>
  useMine.getState().list.find(w => w.communityId === id && isShared(w));

/** Shares the car's latest version of it. */
export async function pushLatest({ id, name }: SharedWidget): Promise<void> {
  const own = ownCopy(id);
  if (!own || !(await ensureSaved(own.id))) return;
  const r = await updateShared(id, { localId: own.id });
  showToast(
    r.ok ? say('cm_pushed', { name }) : communityWords(r, 'cm_update_failed'),
    r.ok ? 'success' : 'error',
  );
  if (r.ok) refresh(id);
}

/** Takes it out of the community; true when it is gone. */
export async function unshare(id: string): Promise<boolean> {
  const r = await removeShared(id);
  if (!r.ok && r.status !== 404) {
    showToast(communityWords(r, 'cm_remove_failed'), 'error');
    return false;
  }
  drop(id);
  return true;
}

export async function remove({ id, name }: SharedWidget): Promise<void> {
  const sure = await confirm({
    title: say('cm_remove_title'),
    message: say('cm_remove_body', { name }),
    confirmLabel: say('cm_remove'),
    cancelLabel: say('cancel'),
    danger: true,
  });
  if (!sure || !(await unshare(id))) return;
  showToast(say('cm_removed', { name }), 'success');
  loadMine();
}
