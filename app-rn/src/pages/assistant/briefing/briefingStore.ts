// Shared: Trip Briefing: what the car knows of the driver's routines, and the changes made here.
import { create } from 'zustand';
import {
  BriefingError,
  changeBriefing,
  getBriefing,
  learnFromTrips,
  type Briefing,
  type BriefingChange,
  type BriefingRoutine,
  type BriefingSettings,
} from '@api/endpoints/tripBriefing';
import { storageApi } from '@api/endpoints/externalStorage';
import { getTripConfig } from '@api/endpoints/trip';
import { getVoiceStatus } from '@api/endpoints/voiceAssistant';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { askedToSignIn } from '@auth/signInGate';
import { bt, cleanName, navApp, near, type Point } from './briefingText';

const FRESH_MS = 30000;
const WAIT_MS = 120000;
/** A change's answer may come from before it was worked in: look once more after this. */
const RECHECK_MS = 3500;
const SAVE_STUCK_MS = 20000;

interface BriefingState {
  data: Briefing | null;
  failed: boolean;
  learning: boolean;
  /** The car kept reading its trips for too long. */
  gaveUp: boolean;
  /** null: unknown. */
  tripsOn: boolean | null;
  tripCount: number | null;
  voice: { enabled?: boolean; mode?: string } | null;
  /** Settings sent but not answered yet. */
  sent: Partial<BriefingSettings>;
  /** Names typed but not saved, by place. */
  drafts: Record<string, string>;
}

export const useBriefing = create<BriefingState>(() => ({
  data: null,
  failed: false,
  learning: false,
  gaveUp: false,
  tripsOn: null,
  tripCount: null,
  voice: null,
  sent: {},
  drafts: {},
}));
const { getState: get, setState: set } = useBriefing;

let shown = false;
let loading = false;
let loadedAt = 0;
let writing = 0;
let lastWrite = 0;
let lastApplied = 0;
let waitingSince: number | null = null;
let readyTimer: ReturnType<typeof setTimeout> | undefined;
let recheckTimer: ReturnType<typeof setTimeout> | undefined;

function apply(data: Briefing, learned = false) {
  loadedAt = Date.now();
  const count = data.trips ?? (learned ? data.selfTest?.trips : undefined);
  set({ data, failed: false, ...(count != null && { tripCount: count }) });
}

async function load() {
  if (loading) return;
  loading = true;
  set({ failed: false });
  const before = lastWrite;
  try {
    const [data, trips, voice] = await Promise.all([
      getBriefing(),
      getTripConfig().catch(() => null),
      getVoiceStatus().catch(() => null),
    ]);
    set(s => ({
      tripsOn: trips?.config ? trips.config.enabled !== false : null,
      voice: voice?.config ?? s.voice,
    }));
    // Without routines, the number of trips tells "no trips yet" from "no routine yet".
    if (!data.routines?.length && data.trips == null && data.ready !== false) {
      const reply = await storageApi.trips().catch(() => null);
      const count = reply?.data?.storage?.tripsCount;
      if (count != null) set({ tripCount: count });
    }
    // A change made meanwhile already brought something newer.
    if (before === lastWrite || !get().data) apply(data);
    else loadedAt = Date.now();
  } catch (e) {
    if (!askedToSignIn(e)) set({ failed: true });
  }
  loading = false;
  waitReady();
}

/** The car may still be reading its trips. */
function waitReady() {
  if (get().data?.ready !== false) {
    waitingSince = null;
    set({ gaveUp: false });
    return;
  }
  waitingSince ??= Date.now();
  if (Date.now() - waitingSince >= WAIT_MS) return set({ gaveUp: true });
  clearTimeout(readyTimer);
  readyTimer = setTimeout(() => {
    readyTimer = undefined;
    if (shown) load();
  }, 3000);
}

/** Called when the tab is opened and on coming back to it. */
export function showBriefing() {
  shown = true;
  const { data, learning } = get();
  if (loading || learning || writing || readyTimer) return;
  if (data && data.ready !== false && Date.now() - loadedAt < FRESH_MS) return;
  load();
}
export function hideBriefing() {
  shown = false;
  clearTimeout(readyTimer);
  readyTimer = undefined;
}

export function retryBriefing() {
  waitingSince = null;
  set({ gaveUp: false });
  load();
}

function recheck() {
  if (recheckTimer) return;
  recheckTimer = setTimeout(() => {
    recheckTimer = undefined;
    if (!loading && !get().learning) load();
  }, RECHECK_MS);
}

/** `done` tells whether the answer already has the change in it. */
async function write(
  change: BriefingChange,
  done: (data: Briefing) => boolean = () => true,
) {
  const mine = ++lastWrite;
  writing++;
  try {
    const data = await changeBriefing(change);
    // An older change's late answer must not undo a newer one.
    if (mine >= lastApplied) {
      lastApplied = mine;
      apply(data);
    }
    if (!done(data)) recheck();
  } catch (e) {
    // Without an answer it may have been saved anyway.
    if (!(e instanceof BriefingError && e.status >= 400 && e.status < 500))
      recheck();
    throw e;
  } finally {
    writing--;
  }
}

const notSaved = (e?: unknown): void => {
  if (!askedToSignIn(e)) showToast(bt('save_failed'), 'error');
};

/** Shown at once, and taken back if the car doesn't take it. */
export async function saveBriefing(
  patch: Partial<BriefingSettings>,
): Promise<boolean> {
  set(s => ({ sent: { ...s.sent, ...patch } }));
  const settle = () =>
    set(s => ({
      sent: Object.fromEntries(
        Object.entries(s.sent).filter(
          ([k, v]) => patch[k as keyof BriefingSettings] !== v,
        ),
      ),
    }));
  let stuck = false;
  const timer = setTimeout(() => {
    stuck = true;
    settle();
    notSaved();
    recheck();
  }, SAVE_STUCK_MS);
  try {
    await write(['/settings', patch]);
    return true;
  } catch (e) {
    if (!stuck) notSaved(e);
    return false;
  } finally {
    clearTimeout(timer);
    settle();
  }
}

export async function turnOnBriefing() {
  if (await saveBriefing({ enabled: true }))
    showToast(bt('turned_on'), 'success');
}

export const changeRoutine = (
  { id }: BriefingRoutine,
  patch: { hidden?: boolean; app?: string | null; paused?: false },
) =>
  write(['/routine', { id, ...patch }], data => {
    const now = data.routines?.find(r => r.id === id);
    if (!now) return true;
    if (patch.hidden !== undefined && !!now.hidden !== patch.hidden)
      return false;
    return !('app' in patch) || navApp(now.app) === navApp(patch.app);
  }).catch(notSaved);

const later = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function learn() {
  const { data, learning } = get();
  if (learning || !data) return;
  const before = data.learnedMs ?? 0;
  const mine = ++lastWrite;
  const until = Date.now() + WAIT_MS;
  set({ learning: true });
  let reload = false;
  try {
    let learned = await learnFromTrips().catch(e => {
      // No answer: reading again shows whether it finished.
      if (e instanceof BriefingError && e.status >= 400) throw e;
      if (askedToSignIn(e)) throw e;
      return null;
    });
    while (!learned) {
      await later(2000);
      const now = await getBriefing().catch(e => {
        if (Date.now() >= until) throw e;
        return null;
      });
      if ((now?.learnedMs ?? 0) > before) learned = now;
      else if (Date.now() >= until) throw new Error('Not learned');
    }
    if (mine >= lastApplied) {
      lastApplied = mine;
      apply(learned, true);
    } else reload = true;
  } catch (e) {
    if (!askedToSignIn(e))
      showToast(
        bt(
          e instanceof BriefingError && e.status === 503
            ? 'learn_unavailable'
            : 'learn_failed',
        ),
        'error',
      );
  }
  set({ learning: false });
  if (reload) load();
}

export async function forgetPatterns() {
  const sure = await confirm({
    title: bt('forget_confirm_title'),
    message: bt('forget_confirm_body'),
    confirmLabel: bt('forget'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return;
  try {
    await write(['/forget', {}]);
    set({ drafts: {} });
    showToast(bt('forgot'), 'success');
  } catch (e) {
    notSaved(e);
  }
}

export const placeKey = (p: Point) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

export const typeName = (at: Point, name: string) =>
  set(s => ({ drafts: { ...s.drafts, [placeKey(at)]: name } }));

/** True once saved. */
export async function namePlace(at: Point, typed: string): Promise<boolean> {
  const name = cleanName(typed);
  if (!name) {
    showToast(bt('name_needed'), 'warn');
    return false;
  }
  try {
    await write(
      ['/place', { ...at, name }],
      data => !data.unnamed?.some(p => near(p, at)),
    );
  } catch (e) {
    notSaved(e);
    return false;
  }
  set(s => {
    const drafts = { ...s.drafts };
    delete drafts[placeKey(at)];
    return { drafts };
  });
  showToast(bt('saved_name', { name }), 'success');
  return true;
}

export async function clearName(at: Point): Promise<boolean> {
  try {
    await write(['/place', { ...at, remove: true }]);
    showToast(bt('name_cleared'), 'success');
    return true;
  } catch (e) {
    notSaved(e);
    return false;
  }
}
