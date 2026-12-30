// Shared: the notification log: one page of it, its filters, and what is ticked for deleting.
import { create } from 'zustand';
import {
  clearNotifLog,
  deleteNotif,
  deleteNotifs,
  getNotifLog,
  type NotifCategory,
  type NotifItem,
  type NotifLogQuery,
} from '@api/endpoints/notification';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';

type Filters = Omit<NotifLogQuery, 'page'>;

export interface NotifLogState extends NotifLogQuery {
  status: 'loading' | 'ready' | 'error';
  items: NotifItem[];
  total: number;
  totalPages: number;
  categories: NotifCategory[];
  selecting: boolean;
  selected: number[];
}

export const NO_FILTERS: Filters = {
  days: 0,
  range: null,
  group: '',
  severity: '',
};

export const useNotifLog = create<NotifLogState>(() => ({
  ...NO_FILTERS,
  page: 1,
  status: 'loading',
  items: [],
  total: 0,
  totalPages: 1,
  categories: [],
  selecting: false,
  selected: [],
}));
const { getState: get, setState: set } = useNotifLog;

let request = 0;

export async function loadLog(): Promise<void> {
  const mine = ++request;
  set({ status: 'loading' });
  try {
    const r = await getNotifLog(get());
    if (mine !== request) return;
    // Deleting can leave fewer pages than the one asked for.
    if (r.page > r.totalPages) {
      set({ page: r.totalPages });
      return loadLog();
    }
    set(s => ({
      status: 'ready',
      items: r.notifications,
      total: r.total,
      totalPages: r.totalPages,
      page: r.page,
      categories: r.categories ?? s.categories,
    }));
  } catch {
    if (mine !== request) return;
    set({ status: 'error', items: [], total: 0, totalPages: 1 });
    showToast(tr('notiflog.load_failed'), 'error');
  }
}

export function setFilters(change: Partial<Filters>) {
  set({ ...change, page: 1 });
  loadLog();
}

/** The whole log again, nothing ticked. */
export function plainLog() {
  const { days, range, group, severity, selecting } = get();
  if (selecting) setSelecting(false);
  if (days || range || group || severity) setFilters(NO_FILTERS);
}

export function goToPage(page: number) {
  set({ page });
  loadLog();
}

export const setSelecting = (selecting: boolean) =>
  set({ selecting, selected: [] });
export const select = (selected: number[]) => set({ selected });
export const toggleSelected = (id: number) =>
  set(s => ({
    selected: s.selected.includes(id)
      ? s.selected.filter(x => x !== id)
      : [...s.selected, id],
  }));

/** Takes them off the screen at once, then reads the page again for the counts. */
function dropped(ids: number[]) {
  set(s => {
    const items = s.items.filter(n => !ids.includes(n.id));
    return {
      items,
      total: Math.max(0, s.total - (s.items.length - items.length)),
      selected: s.selected.filter(id => !ids.includes(id)),
      page: !items.length && s.page > 1 ? s.page - 1 : s.page,
    };
  });
  loadLog();
}

async function ask(
  texts: { title: string; message: string; confirmLabel: string },
  work: () => Promise<void>,
) {
  const ok = await confirm({
    ...texts,
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  try {
    await work();
  } catch {
    showToast(tr('notiflog.delete_failed'), 'error');
  }
}

export const removeOne = (id: number) =>
  ask(
    {
      title: tr('notiflog.delete_title'),
      message: tr('notiflog.delete_body'),
      confirmLabel: tr('notiflog.delete'),
    },
    async () => {
      await deleteNotif(id);
      showToast(tr('notiflog.deleted'), 'success');
      dropped([id]);
    },
  );

export function removeSelected() {
  const ids = get().selected;
  return ask(
    {
      title: tr('notiflog.bulk_confirm_title'),
      message: tr('notiflog.bulk_confirm_body', { n: ids.length }),
      confirmLabel: tr('notiflog.delete'),
    },
    async () => {
      const n = (await deleteNotifs(ids)) ?? ids.length;
      showToast(tr('notiflog.bulk_deleted', { n }), 'success');
      dropped(ids);
    },
  );
}

export const clearLog = () =>
  ask(
    {
      title: tr('notiflog.clear_title'),
      message: tr('notiflog.clear_body'),
      confirmLabel: tr('notiflog.clear_all'),
    },
    async () => {
      await clearNotifLog();
      showToast(tr('notiflog.cleared'), 'success');
      set({ selecting: false, selected: [], page: 1 });
      loadLog();
    },
  );
