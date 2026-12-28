// Browser: the sidebar's and the Dashboard's data: /status, /api/vehicle/state, the learned range, and the commands under way.
import { AppState } from 'react-native';
import { create } from 'zustand';
import {
  getCarState,
  getCarStatus,
  setRangeFirst,
  type CarState,
  type CarStatus,
} from '@api/endpoints/browserDashboard.web';
import { sendCommand } from '@api/endpoints/quickControls';
import { getTripRange, type RangeReply } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { askedToSignIn, useSignInGate } from '@auth/signInGate';
import { within } from '@api/within';
import { openParts } from './carGlance';

export type Health = 'live' | 'stale' | 'disconnected';

interface Dash {
  status: CarStatus | null;
  /** performance.now() of the last good status: a clip counts on from there. */
  statusAt: number;
  health: Health;
  /** The last charge the car told, in percent. */
  soc: number | null;
  /** Empty until the first answer, and when the car stopped answering. */
  car: CarState;
  carAt: number;
  learned: RangeReply | null;
  /** The learned range leads, not the car's own. */
  learnedFirst: boolean;
  savingFirst: boolean;
  /** Commands under way, by button. */
  pending: Record<string, boolean>;
  /** The drawn car answers a flash or a find. */
  cue: { find: boolean; id: number } | null;
}

export const useDash = create<Dash>(() => ({
  status: null,
  statusAt: 0,
  health: 'live',
  soc: null,
  car: {},
  carAt: 0,
  learned: null,
  learnedFirst: true,
  savingFirst: false,
  pending: {},
  cue: null,
}));
const get = useDash.getState;
const set = useDash.setState;

// ---- Status

const EVERY_MS = 5000;
const RETRY_MS = 1500;
const STALE_AFTER = 2;
const GONE_AFTER = 5;
const RANGE_MS = 60000;
let failures = 0;
let rangeAt = -Infinity;

async function readLearnedRange() {
  if (performance.now() - rangeAt < RANGE_MS) return;
  rangeAt = performance.now();
  // Without an answer the last one stays.
  const learned = await within(15000, getTripRange).catch(() => null);
  if (learned) set({ learned });
}

/** False when it should be tried again soon. */
async function readStatus(): Promise<boolean> {
  try {
    const status = await within(8000, getCarStatus);
    failures = 0;
    set(s => ({
      status,
      statusAt: performance.now(),
      health: 'live',
      soc: status.soc?.percent ?? s.soc,
      learnedFirst:
        !s.savingFirst && typeof status.personalizedRangeFirst === 'boolean'
          ? status.personalizedRangeFirst
          : s.learnedFirst,
    }));
    readLearnedRange();
    return true;
  } catch (e) {
    if (askedToSignIn(e)) return true;
    failures++;
    if (failures >= GONE_AFTER) set({ health: 'disconnected' });
    else if (failures >= STALE_AFTER) set({ health: 'stale' });
    return false;
  }
}

let watchers = 0;
let stopReading = () => {};

function startReading() {
  let over = false;
  let busy = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = async () => {
    clearTimeout(timer);
    if (busy || over || AppState.currentState === 'background') return;
    busy = true;
    const ok = await readStatus();
    busy = false;
    if (!over) timer = setTimeout(run, ok ? EVERY_MS : RETRY_MS);
  };
  run();
  const app = AppState.addEventListener('change', s => {
    if (s === 'active') run();
  });
  const signedIn = useSignInGate.subscribe(s => {
    if (!s.needed) run();
  });
  window.addEventListener('online', run);
  return () => {
    over = true;
    clearTimeout(timer);
    app.remove();
    signedIn();
    window.removeEventListener('online', run);
  };
}

/** Keeps the status fresh until the returned function is called; however many ask, it is read once. */
export function watchStatus() {
  if (watchers++ === 0) stopReading = startReading();
  return () => {
    if (--watchers === 0) stopReading();
  };
}

/** For the map, which asks as if it read the car itself. */
export const statusForMap = async () => {
  const { status, health } = get();
  if (!status || health !== 'live') throw new Error('no status');
  return status;
};

// ---- Doors, windows, tyres

let carFailures = 0;
let reading: Promise<void> | null = null;
let again = false;

export function readCar(): Promise<void> {
  if (reading) {
    // After a command: what is being read may be older than it.
    again = true;
    return reading;
  }
  reading = within(8000, getCarState)
    .then(car => {
      if (car.success !== true) throw new Error('no vehicle state');
      carFailures = 0;
      set({ car, carAt: Date.now() });
    })
    .catch(() => {
      if (++carFailures >= STALE_AFTER) set({ car: {}, carAt: Date.now() });
    })
    .finally(() => {
      reading = null;
      if (!again) return;
      again = false;
      readCar();
    });
  return reading;
}

// ---- Range

export async function preferLearned(learnedFirst: boolean) {
  if (get().savingFirst) return;
  set({ savingFirst: true });
  const r = await setRangeFirst(learnedFirst).catch(() => null);
  const saved = r?.success && r.personalizedRangeFirst === learnedFirst;
  set(s => ({
    savingFirst: false,
    learnedFirst: saved ? learnedFirst : s.learnedFirst,
  }));
  if (!saved) showToast(tr('dashboard.range_preference_failed'), 'error');
}

// ---- Commands

const OPEN_KNOWN_MS = 20000;

/** Sends one command; its button waits meanwhile. */
export async function send(
  button: string,
  path: string,
  body?: object,
  words: { sent?: string; failed?: string } = {},
) {
  if (get().pending[button]) return;
  if (path === '/api/vehicle/lock') {
    const { car, carAt } = get();
    const parts = openParts(car).join(', ');
    if (parts && Date.now() - carAt < OPEN_KNOWN_MS)
      showToast(tr('dashboard.lock_door_open_warning', { parts }), 'warn');
  }
  set(s => ({ pending: { ...s.pending, [button]: true } }));
  const r = await sendCommand(path, body);
  set(s => ({ pending: { ...s.pending, [button]: false } }));
  const ok = r.success === true;
  const find = path === '/api/vehicle/find-car';
  if (ok && (find || path === '/api/vehicle/flash'))
    set(s => ({ cue: { find, id: (s.cue?.id ?? 0) + 1 } }));
  showToast(
    r.message ||
      r.error ||
      tr(
        ok
          ? words.sent ?? 'dashboard.toast_command_sent'
          : words.failed ?? 'dashboard.toast_command_failed',
      ),
    ok ? 'success' : 'error',
  );
  setTimeout(readCar, 700);
}
