// Shared: the shared automations being browsed, and which of them came from this car.
import { create } from 'zustand';
import {
  addShared,
  browse,
  getPublished,
  report,
  unpublish,
  type Page,
  type Published,
  type Query,
} from '@api/endpoints/community';
import type { Automation } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { askedToSignIn } from '@auth/signInGate';
import { loadAutomations } from '@features/automations/automationsStore';

interface CommunityState {
  query: Query;
  page: Page | null;
  /** Why there is no page: the catalog's words, or ours. */
  error: string | null;
  published: Published;
}

export const useSharedRules = create<CommunityState>(() => ({
  query: {
    sort: 'updated',
    category: 'all',
    text: '',
    minRating: 0,
    minDownloads: 0,
    mineOnly: false,
  },
  page: null,
  error: null,
  published: { author: '', ids: {} },
}));
const get = useSharedRules.getState;
const set = useSharedRules.setState;
const say = (key: string) => tr(`community.${key}`);

let turn = 0;
export async function loadPage(n = get().page?.page ?? 1) {
  const mine = ++turn;
  try {
    const page = await browse(get().query, n);
    if (mine === turn) set({ page, error: null });
  } catch (e) {
    if (mine !== turn || askedToSignIn(e)) return;
    set({ page: null, error: (e as Error).message || say('load_failed') });
  }
}

export function filter(change: Partial<Query>) {
  set(s => ({ query: { ...s.query, ...change } }));
  loadPage(1);
}

export const isFiltered = (q: Query) =>
  !!q.text || q.category !== 'all' || q.minRating > 0 || q.minDownloads > 0;

export async function loadPublished(): Promise<Published> {
  try {
    set({ published: await getPublished() });
  } catch {
    // what was known still helps
  }
  return get().published;
}

/** The automation on this car a shared one came from: the one published as it, or one of the same name. */
export function localCopy(
  shared: { id: string; name?: string },
  local: Record<string, Automation>,
): string | undefined {
  const { ids } = get().published;
  const published = Object.keys(ids).find(
    id => ids[id] === shared.id && local[id],
  );
  if (published) return published;
  const plain = (name?: string) => (name ?? '').trim().toLowerCase();
  const name = plain(shared.name);
  return name
    ? Object.keys(local).find(id => plain(local[id].name) === name)
    : undefined;
}

export async function add(id: string, name = '') {
  const sure = await confirm({
    title: say('add_title'),
    message: tr('community.add_body', { name }),
    confirmLabel: say('add'),
    cancelLabel: tr('common.cancel'),
  });
  if (!sure) return;
  const { success, error } = await addShared(id).catch(() => ({
    success: false,
    error: undefined,
  }));
  if (success) loadAutomations();
  showToast(
    success ? say('added_disabled') : error || say('add_failed'),
    success ? 'success' : 'error',
  );
}

/** True when it is gone from the catalog. */
export async function remove(id: string, name = ''): Promise<boolean> {
  const sure = await confirm({
    title: say('unpublish_title'),
    message: tr('community.unpublish_body', { name }),
    confirmLabel: say('unpublish'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return false;
  const r = await unpublish(id).catch(() => ({
    done: false,
    notOwner: false,
    error: undefined,
  }));
  if (r.done) {
    showToast(say('unpublished'), 'success');
    loadPublished();
    loadPage();
  } else {
    showToast(
      r.notOwner ? say('unpublish_not_owner') : r.error || tr('errors.generic'),
      'error',
    );
  }
  return r.done;
}

export async function reportShared(id: string) {
  const sure = await confirm({
    title: say('report_title'),
    message: say('report_body'),
    confirmLabel: say('report'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return;
  const r = await report(id).catch(() => null);
  showToast(
    r?.ok ? say('reported') : r?.error || tr('errors.generic'),
    r?.ok ? 'success' : 'error',
  );
}
