// Shared: SafeKeep's setup, what it is doing, and the edits not saved yet.
import { create } from 'zustand';
import {
  safeKeepApi,
  type LaneId,
  type Limits,
  type NotifyOn,
  type QueueItem,
  type Reply,
  type Route,
  type SafeKeepConfig,
  type SafeKeepStatus,
  type Webhook,
} from '@api/endpoints/safeKeep';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { LANES, newRoute } from './lanes';
import { savedTab } from '@hooks/savedTab';
import { sk } from '@features/safeKeep/safeKeepText';

export type SafeKeepTab =
  | 'overview'
  | 'storage'
  | 'backup'
  | 'limits'
  | 'activity';

/** The numbers as typed. */
export type LimitsDraft = Required<
  Pick<
    Limits,
    | 'mobileResetDay'
    | 'pauseForLiveView'
    | 'maxConcurrent'
    | 'parkedMaxMinutes'
    | 'min12vDeci'
    | 'homeSsids'
  >
> & {
  mobileCapMb: string;
  drivingMaxMbps: string;
  mobileMaxMbps: string;
  wifiMaxMbps: string;
  pinMaxGb: string;
  lockMaxGb: string;
  vehicleName: string;
  notify: Required<NotifyOn>;
  webhooks: Webhook[];
};

/** An open dialog that follows the car. `n` tells one from the next. */
type LiveDialog = { n: number } & (
  | { kind: 'test'; id: string }
  | { kind: 'link'; type: string; params: object }
);

interface SafeKeepState {
  page: 'loading' | 'ready' | 'error';
  tab: SafeKeepTab;
  config: SafeKeepConfig;
  /** Storage services this build can sign in to by itself. */
  apps: Record<string, boolean>;
  status: SafeKeepStatus;
  /** The drafts: null for a kind of file that isn't backed up. */
  lanes: Record<LaneId, Route | null>;
  limits: LimitsDraft;
  busy: boolean;
  /** The last read of the setup failed: nothing is written over it. */
  stale: boolean;
  dialog: LiveDialog | null;
  filter: '' | 'FAILED' | 'DONE';
  queue: QueueItem[] | null;
}

function limitsOf(c: SafeKeepConfig): LimitsDraft {
  const l = c.limits ?? {};
  const n = c.notify ?? {};
  return {
    mobileCapMb: String(l.mobileCapMb ?? 500),
    mobileResetDay: l.mobileResetDay || 1,
    drivingMaxMbps: String(l.drivingMaxMbps ?? 2),
    mobileMaxMbps: String(l.mobileMaxMbps ?? 1),
    wifiMaxMbps: String(l.wifiMaxMbps || 0),
    pauseForLiveView: l.pauseForLiveView !== false,
    maxConcurrent: l.maxConcurrent || 2,
    parkedMaxMinutes: l.parkedMaxMinutes ?? 60,
    min12vDeci: l.min12vDeci || 122,
    homeSsids: l.homeSsids ?? [],
    pinMaxGb: String(l.pinMaxGb || 4),
    lockMaxGb: String(l.lockMaxGb || 8),
    vehicleName: c.vehicleName || 'My Car',
    notify: {
      needsAuth: n.needsAuth !== false,
      quota: n.quota !== false,
      mobileCap: n.mobileCap !== false,
      evidenceSaved: !!n.evidenceSaved,
    },
    webhooks: c.webhooks ?? [],
  };
}

const lanesOf = (c: SafeKeepConfig) =>
  Object.fromEntries(
    LANES.map(l => [l.id, c.routes?.find(r => r.lane === l.id) ?? null]),
  ) as Record<LaneId, Route | null>;

export const useSafeKeep = create<SafeKeepState>(() => ({
  page: 'loading',
  tab: savedTab('safekeep', [
    'overview',
    'storage',
    'backup',
    'limits',
    'activity',
  ]),
  config: {},
  apps: {},
  status: {},
  lanes: lanesOf({}),
  limits: limitsOf({}),
  busy: false,
  stale: false,
  dialog: null,
  filter: '',
  queue: null,
}));
const { getState: get, setState: set } = useSafeKeep;

export const storages = () => get().config.destinations ?? [];
export const openTab = (tab: SafeKeepTab) => set({ tab });
/** What to say about a refused change. */
export const refusal = (r: Reply) => r.message || r.error || tr('common.error');

/** Counts reads, so a late one never replaces a newer. */
let version = 0;

export async function refreshStatus(): Promise<void> {
  const mine = ++version;
  const status = await safeKeepApi.status();
  // An error reply says nothing about the state.
  if (typeof status.enabled !== 'boolean' || mine !== version) return;
  // Switched from another device: the setup may have changed with it.
  if (!get().busy && status.enabled !== !!get().status.enabled)
    return loadSafeKeep();
  set({ status });
}

/** Storages in any order: one taken off and put back is not a change. */
const plain = (draft: object) =>
  JSON.stringify(draft, (key, value) =>
    key === 'dest' && Array.isArray(value) ? [...value].sort() : value,
  );
export const lanesEdited = () =>
  plain(get().lanes) !== plain(lanesOf(get().config));
const limitsEdited = () =>
  plain(get().limits) !== plain(limitsOf(get().config));

/** Everything again; edits not saved yet stay. */
export async function loadSafeKeep(): Promise<void> {
  const mine = ++version;
  const [c, status] = await Promise.all([
    safeKeepApi.config(),
    safeKeepApi.status(),
  ]);
  if (mine !== version) return;
  // An error reply is not an empty setup: nothing may be shown or saved from it.
  if (!c.config || typeof status.enabled !== 'boolean') {
    set({ stale: true });
    if (get().page === 'ready') showToast(sk('load_failed'), 'error');
    else set({ page: 'error' });
    return;
  }
  const { config } = c;
  const ready = get().page === 'ready';
  const ids = (list?: { id: string }[]) => list?.map(d => d.id).join();
  // Adding or removing a storage makes the car change the rules: those are shown.
  const keepLanes =
    ready &&
    ids(config.destinations) === ids(get().config.destinations) &&
    lanesEdited();
  const keepLimits = ready && limitsEdited();
  set({
    page: 'ready',
    stale: false,
    config,
    apps: c.oauthApps ?? {},
    status,
    ...(!keepLanes && { lanes: lanesOf(config) }),
    ...(!keepLimits && { limits: limitsOf(config) }),
  });
}

/** While the page is open: what the car is doing, and the uploads while they are shown. */
export async function pollSafeKeep(queue: boolean): Promise<void> {
  if (get().page !== 'ready') return loadSafeKeep();
  await refreshStatus();
  if (queue && get().status.enabled) await loadQueue();
}

export function setLane(id: LaneId, route: Route | null) {
  set(s => ({ lanes: { ...s.lanes, [id]: route } }));
}
export const switchLane = (id: LaneId, on: boolean) =>
  setLane(id, on ? newRoute(id, storages()) : null);
export const editLimits = (change: Partial<LimitsDraft>) =>
  set(s => ({ limits: { ...s.limits, ...change } }));

/** False, with a word about it, while SafeKeep is off: most of it only works while it is on. */
export function needsOn(): boolean {
  if (get().status.enabled) return true;
  showToast(sk('turn_on_first'), 'warn');
  openTab('overview');
  return false;
}

async function busily<T>(work: () => Promise<T>): Promise<T | undefined> {
  if (get().busy) return undefined;
  set({ busy: true });
  try {
    return await work();
  } finally {
    set({ busy: false });
  }
}

export const setEnabled = (on: boolean) =>
  busily(async () => {
    const r = await safeKeepApi.enable(on);
    if (r.success) showToast(sk(on ? 'turned_on' : 'turned_off'), 'success');
    else showToast(sk('toggle_failed'), 'error');
    await loadSafeKeep();
    if (r.success && on && !storages().length) openTab('storage');
    return r.success;
  });

export const syncNow = () =>
  busily(async () => {
    const r = await safeKeepApi.syncNow();
    showToast(
      r.success ? sk('syncing') : refusal(r),
      r.success ? 'success' : 'error',
    );
    setTimeout(refreshStatus, 800);
  });
const thenStatus = (send: () => Promise<Reply>) =>
  busily(async () => {
    const r = await send();
    if (!r.success) showToast(refusal(r), 'error');
    await refreshStatus();
  });
export const pause = (minutes: number) =>
  thenStatus(() => safeKeepApi.pause(minutes));
export const resume = () => thenStatus(safeKeepApi.resume);

const save = (change: SafeKeepConfig, of: 'lanes' | 'limits') =>
  busily(async () => {
    const sent = get()[of];
    const r = await safeKeepApi.save(change);
    if (!r.success) {
      showToast(
        r.error === 'bad_conditions' ? sk('err_conditions') : refusal(r),
        'error',
      );
      return;
    }
    showToast(sk('saved'), 'success');
    const config = { ...get().config, ...change };
    set({ config });
    // Edited again meanwhile, it stays as it is.
    if (get()[of] === sent)
      set(
        of === 'lanes'
          ? { lanes: lanesOf(config) }
          : { limits: limitsOf(config) },
      );
    await loadSafeKeep();
  });

export function saveLanes() {
  if (!needsOn()) return;
  const { lanes } = get();
  const routes = LANES.flatMap(({ id }) => {
    const r = lanes[id];
    return r?.dest?.length ? [r] : [];
  });
  save({ routes }, 'lanes');
}

export function saveLimits() {
  const { limits: d } = get();
  const least = (text: string, min: number, other: number) =>
    Math.max(min, parseFloat(text.replace(',', '.')) || other);
  const change: SafeKeepConfig = {
    limits: {
      mobileCapMb: Math.floor(least(d.mobileCapMb, 0, 0)),
      mobileResetDay: d.mobileResetDay,
      drivingMaxMbps: least(d.drivingMaxMbps, 0, 0),
      mobileMaxMbps: least(d.mobileMaxMbps, 0, 0),
      wifiMaxMbps: least(d.wifiMaxMbps, 0, 0),
      pauseForLiveView: d.pauseForLiveView,
      maxConcurrent: d.maxConcurrent,
      parkedMaxMinutes: d.parkedMaxMinutes,
      min12vDeci: d.min12vDeci,
      homeSsids: d.homeSsids,
      pinMaxGb: least(d.pinMaxGb, 0.5, 4),
      lockMaxGb: least(d.lockMaxGb, 0.5, 8),
    },
    notify: d.notify,
    vehicleName: d.vehicleName.trim() || 'My Car',
    webhooks: d.webhooks,
  };
  save(change, 'limits');
}

let dialogs = 0;
export const testStorage = (id: string) =>
  set({ dialog: { n: ++dialogs, kind: 'test', id } });
export const linkStorage = (type: string, params: object) =>
  set({ dialog: { n: ++dialogs, kind: 'link', type, params } });
export const closeDialog = () => set({ dialog: null });

async function loadQueue(): Promise<void> {
  const { filter } = get();
  const r = await safeKeepApi.queue(filter);
  if (get().filter === filter && r.success) set({ queue: r.items ?? [] });
}
export function setFilter(filter: SafeKeepState['filter']) {
  set({ filter, queue: null });
  loadQueue();
}
export async function retry(id?: number) {
  const r = await safeKeepApi.retry(id);
  if (!r.success) showToast(refusal(r), 'error');
  else if (id === undefined)
    showToast(sk('retrying_n', { n: r.count ?? 0 }), 'info');
  await loadQueue();
}
export async function skip(id: number) {
  const r = await safeKeepApi.skip(id);
  if (!r.success) showToast(refusal(r), 'error');
  await loadQueue();
}
