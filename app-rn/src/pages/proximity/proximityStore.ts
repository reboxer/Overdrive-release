// Shared: Proximity's live status and the rules being edited. While the page is shown and Proximity is on, each
// request waits in the car until something changes; when off, a slow refresh keeps the Bluetooth badge right.
import { create } from 'zustand';
import { SignInRequired } from '@api/client';
import {
  captureSignal,
  getPairedDevices,
  getProximity,
  getSafeZones,
  saveProximity,
  serverText,
  type PairedDevice,
  type ProximityConfig,
  type ProximityStatus,
  type SafeZone,
} from '@api/endpoints/remoteAccess';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import {
  AWAY,
  configOf,
  DraftError,
  draftOf,
  draftPhone,
  keep,
  keptOf,
  MAX_PHONES,
  MAX_ZONES,
  NEAR,
  phonesOf,
  sameAddress,
  say,
  supports,
  switchMode,
  type AdvancedKept,
  type Draft,
  type DraftPhone,
} from './proximityDraft';
import { signalFor, signalProof } from './view/phones';

export interface Sample {
  time: number;
  raw: number;
  filtered: number;
}
type Side = 'near' | 'away';
type Capture = { value: number; sampleCount: number };

export interface ProximityState {
  page: 'loading' | 'ready' | 'signin' | 'error';
  status: ProximityStatus | null;
  /** When the status arrived; its ages grow from here. */
  receivedAt: number;
  /** Requests failed in a row. */
  failures: number;
  stream: 'off' | 'live' | 'paused' | 'reconnecting' | 'unavailable';
  draft: Draft | null;
  dirty: boolean;
  /** Advanced values set aside while Basic mode is on. */
  kept: AdvancedKept | null;
  saving: boolean;
  saveNote: 'stored' | 'saved' | 'unsaved' | 'failed';
  saveError: string;
  error: string;
  /** The phone the live card, chart and thresholds show. */
  viewAddress: string;
  devices: PairedDevice[] | null;
  zones: SafeZone[] | null;
  zonesFailed: boolean;
  /** A save was refused because no location is chosen. */
  zonesMissing: boolean;
  captures: Record<string, Partial<Record<Side, Capture>>>;
  capturing: Side | null;
  /** The last capture, for the line under the buttons. */
  captured: Side | null;
  samples: Sample[];
  refreshing: boolean;
}

export const useProximity = create<ProximityState>(() => ({
  page: 'loading',
  status: null,
  receivedAt: 0,
  failures: 0,
  stream: 'off',
  draft: null,
  dirty: false,
  kept: null,
  saving: false,
  saveNote: 'stored',
  saveError: '',
  error: '',
  viewAddress: '',
  devices: null,
  zones: null,
  zonesFailed: false,
  zonesMissing: false,
  captures: {},
  capturing: null,
  captured: null,
  samples: [],
  refreshing: false,
}));
const { getState: get, setState: set } = useProximity;

const text = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---- Status ----

const HISTORY = 90000;
/** Sessions of the car's service that already ended: a late answer from one is dropped. */
let retired: string[] = [];
/** Moves on with every save: a status read before it is older. */
let mutation = 0;

function withSample(s: ProximityState, status: ProximityStatus): Sample[] {
  if (!status.config?.enabled) return [];
  const signal = signalFor(status, s.viewAddress);
  const last = s.samples[s.samples.length - 1];
  const time = signal.timestampMs;
  if (
    !supports(status, 'bluetooth') ||
    typeof time !== 'number' ||
    time === last?.time ||
    !signalProof(signal, status, Date.now(), Date.now()).rssi
  )
    return s.samples;
  return [
    ...s.samples,
    {
      time,
      raw: signal.rawRssi as number,
      filtered: signal.filteredRssi as number,
    },
  ]
    .filter(x => x.time >= time - HISTORY)
    .slice(-180);
}

/** force: the rules on screen become the car's, also when they were being edited. */
function accept(status: ProximityStatus, force: boolean) {
  const { config, sessionId, sequence } = status;
  if (!config) throw new Error(say('status_incomplete'));
  const s = get();
  const before = s.status;
  if (sessionId && retired.includes(sessionId)) return;
  const restarted =
    !!sessionId && !!before?.sessionId && before.sessionId !== sessionId;
  if (restarted) retired = [...retired, before.sessionId as string].slice(-8);
  else if (
    sequence !== undefined &&
    before?.sequence !== undefined &&
    sequence < before.sequence
  )
    return;
  const next: Partial<ProximityState> = {
    page: 'ready',
    status,
    receivedAt: Date.now(),
    failures: 0,
  };
  if (force || !s.dirty || !s.draft) {
    const phones = phonesOf(config);
    const known = phones.some(p => sameAddress(p.address, s.viewAddress));
    next.draft = draftOf(config);
    next.viewAddress = known
      ? s.viewAddress
      : config.deviceAddress || phones[0]?.address || '';
  }
  const viewed = { ...s, ...next };
  if (restarted || viewed.viewAddress !== s.viewAddress) viewed.samples = [];
  set({ ...next, samples: withSample(viewed, status) });
}

// ---- Live connection ----

const ANSWER_LIMIT = 16000;
const OFF_REFRESH = 10000;

/** One per visit; a request of an ended visit is dropped. */
let visit: {
  timer?: ReturnType<typeof setTimeout>;
  request?: AbortController;
} | null = null;

function schedule(delay: number) {
  const mine = visit;
  if (!mine) return;
  clearTimeout(mine.timer);
  mine.timer = setTimeout(poll, delay);
}

async function poll() {
  const mine = visit;
  if (!mine || mine.request) return;
  const seen = mutation;
  const { status } = get();
  const live = !!status?.config?.enabled;
  const request = new AbortController();
  mine.request = request;
  const limit = setTimeout(() => request.abort(), ANSWER_LIMIT);
  try {
    const next = await getProximity(
      live ? status?.sequence : undefined,
      request.signal,
    );
    if (visit !== mine) return;
    if (seen === mutation) accept(next, false);
    const on = !!get().status?.config?.enabled;
    set({ failures: 0, stream: on ? 'live' : 'off' });
    mine.request = undefined;
    schedule(on ? 250 : OFF_REFRESH);
  } catch (e) {
    if (visit !== mine) return;
    mine.request = undefined;
    if (e instanceof SignInRequired) return set({ page: 'signin' });
    // Stopped by a save: it starts the next one itself.
    if (seen !== mutation) return schedule(250);
    const failures = get().failures + 1;
    set(s => ({
      failures,
      page: s.status ? s.page : 'error',
      stream: s.status?.config?.enabled ? 'reconnecting' : 'unavailable',
      error: s.status ? s.error : text(e),
    }));
    schedule(Math.min(10000, 1500 * failures));
  } finally {
    clearTimeout(limit);
  }
}

/** The page is shown; returns what to run when it is left or the app goes to the background. */
export function visitProximity(): () => void {
  leave();
  visit = {};
  poll();
  loadZones();
  loadDevices();
  return () => {
    leave();
    if (get().stream !== 'off') set({ stream: 'paused' });
  };
}

function leave() {
  clearTimeout(visit?.timer);
  visit?.request?.abort();
  visit = null;
}

function loadDevices(): Promise<void> {
  return getPairedDevices().then(
    devices => set({ devices }),
    e => {
      if (e instanceof SignInRequired) return;
      set(s => ({ devices: s.devices ?? [], error: text(e) }));
    },
  );
}

function loadZones(): Promise<void> {
  return getSafeZones().then(
    zones =>
      zones
        ? set({ zones: zones.slice(0, MAX_ZONES), zonesFailed: false })
        : set({ zonesFailed: true }),
    () => set({ zonesFailed: true }),
  );
}

export async function refreshProximity(): Promise<void> {
  if (get().refreshing) return;
  set({ refreshing: true, error: '' });
  const seen = mutation;
  await Promise.all([
    getProximity().then(
      status => seen === mutation && accept(status, false),
      e => {
        if (e instanceof SignInRequired) set({ page: 'signin' });
        else if (seen === mutation)
          set({ error: text(e), stream: 'unavailable' });
      },
    ),
    loadDevices(),
    loadZones(),
  ]);
  set({ refreshing: false });
  if (!visit?.request) schedule(250);
}

// ---- Editing ----

export function edit(change: Partial<Draft> | ((d: Draft) => Partial<Draft>)) {
  set(s => {
    if (!s.draft || s.saving) return s;
    const patch = typeof change === 'function' ? change(s.draft) : change;
    const draft = { ...s.draft, ...patch };
    return {
      draft,
      dirty: true,
      saveNote: 'unsaved',
      zonesMissing: s.zonesMissing && !draft.zoneIds.length,
    };
  });
}

const keptNow = (s: ProximityState): AdvancedKept =>
  s.kept ?? keptOf(s.status?.savedConfig ?? s.status?.config ?? {});

export function setAdvanced(on: boolean) {
  const s = get();
  if (!s.draft) return;
  const { draft } = s;
  if (!on) set({ kept: keep(draft) });
  edit(switchMode(draft, on, keptNow(s)));
}

export function setKeyFob(on: boolean) {
  edit(
    on
      ? { keyFob: true }
      : {
          keyFob: false,
          keyFobLock: false,
          phonePriority: false,
          lockWithKeyInside: false,
        },
  );
}

/** Only a draft: pairing, thresholds and the shared Bluetooth setting stay. */
export const keyFobOnly = () =>
  edit(d => ({
    keyFob: true,
    preview: true,
    phones: d.phones.map(p => ({ ...p, enabled: false })),
  }));

export function viewPhone(address: string) {
  set({ viewAddress: address, samples: [], captured: null });
}

export const editPhone = (address: string, change: Partial<DraftPhone>) =>
  edit(d => ({
    phones: d.phones.map(p =>
      sameAddress(p.address, address) ? { ...p, ...change } : p,
    ),
  }));

export function addPhone(address: string) {
  const { devices, draft, saving } = get();
  const device = devices?.find(x => x.address === address);
  if (!device || !draft || saving || draft.phones.length >= MAX_PHONES) return;
  if (draft.phones.some(p => sameAddress(p.address, address))) return;
  edit({
    phones: [
      ...draft.phones,
      draftPhone({ ...device, nearThreshold: NEAR, awayThreshold: AWAY }),
    ],
  });
  viewPhone(device.address);
}

export function removePhone(address: string) {
  edit(d => ({ phones: d.phones.filter(p => p.address !== address) }));
  const s = get();
  const captures = { ...s.captures };
  delete captures[address];
  set({ captures });
  if (s.viewAddress === address) viewPhone(s.draft?.phones[0]?.address ?? '');
}

export function toggleZone(id: string) {
  const { draft } = get();
  if (!draft) return;
  const on = draft.zoneIds.includes(id);
  if (!on && draft.zoneIds.length >= MAX_ZONES)
    return showToast(say('safe_zones_max'), 'error');
  edit({
    zoneIds: on ? draft.zoneIds.filter(z => z !== id) : [...draft.zoneIds, id],
  });
}

// ---- Saving ----

/** Sends one change; the waiting status request is dropped, so an older answer can't undo it. */
async function send(
  config: ProximityConfig,
  force: boolean,
): Promise<ProximityStatus> {
  set({ saving: true });
  mutation++;
  visit?.request?.abort();
  try {
    const status = await saveProximity(config);
    mutation++;
    accept(status, force);
    return status;
  } finally {
    set({ saving: false });
    if (visit && !visit.request) schedule(250);
  }
}

/** The page scrolls to the locations when this returns 'zones'. */
export async function saveRules(): Promise<'zones' | void> {
  const s = get();
  if (!s.draft || !s.status || s.saving) return;
  set({ saveError: '', error: '' });
  try {
    await send(configOf(s.draft, s.status, keptNow(s), s.viewAddress), true);
    set({ dirty: false, kept: null, saveNote: 'saved', zonesMissing: false });
    showToast(say('rules_saved'), 'success');
  } catch (e) {
    const zones = e instanceof DraftError && e.zones;
    set({
      dirty: true,
      saveNote: 'failed',
      saveError: text(e),
      zonesMissing: zones,
    });
    if (zones) return 'zones';
  }
}

/** Shared with other pages, so it is saved on its own at once and never sent with the rules. */
export async function setKeepBluetooth(on: boolean) {
  if (get().saving) return;
  set({ error: '' });
  try {
    const { config } = await send({ keepBluetoothOn: on }, false);
    showToast(
      say(
        config?.keepBluetoothOn ? 'bluetooth_saved_on' : 'bluetooth_saved_off',
      ),
      'success',
    );
  } catch (e) {
    set({
      error: tr('common.label_value', {
        label: say('bluetooth_save_failed'),
        value: text(e),
      }),
    });
  }
}

/** Switching on also sends the sources and limits on screen, so it starts with what the user sees. */
export async function setMaster(on: boolean): Promise<'zones' | void> {
  const s = get();
  if (!s.draft || !s.status || s.saving) return;
  set({ error: '' });
  let change: ProximityConfig = { enabled: on };
  if (on) {
    if (!s.draft.keyFob && !s.draft.phones.some(p => p.enabled))
      return set({ error: say('error_needs_source') });
    try {
      const c = configOf(s.draft, s.status, keptNow(s), s.viewAddress);
      change = {
        enabled: true,
        deviceAddress: c.deviceAddress,
        deviceName: c.deviceName,
        keyFobEnabled: c.keyFobEnabled,
        keyFobLockEnabled: c.keyFobLockEnabled,
        phonePriority: c.phonePriority,
        lockWithKeyInside: c.lockWithKeyInside,
        restrictLockToOutsideSafeZones: c.restrictLockToOutsideSafeZones,
        restrictUnlockToOutsideSafeZones: c.restrictUnlockToOutsideSafeZones,
        parkedBluetoothSafeZoneEnabled: c.parkedBluetoothSafeZoneEnabled,
        parkedPhoneAudioOff: c.parkedPhoneAudioOff,
        proximitySafeZoneIds: c.proximitySafeZoneIds,
        phones: c.phones,
        nearThreshold: c.nearThreshold,
        awayThreshold: c.awayThreshold,
      };
    } catch (e) {
      const zones = e instanceof DraftError && e.zones;
      set({ error: text(e), zonesMissing: zones });
      return zones ? 'zones' : undefined;
    }
  }
  try {
    const { config, events, runtime } = await send(change, false);
    if (!!config?.enabled === on) {
      set({ stream: on ? 'live' : 'off' });
      showToast(
        say(
          on
            ? 'master_enabled_toast'
            : runtime?.cleanupPending
            ? 'master_cleanup_toast'
            : 'master_disabled_toast',
        ),
        'success',
      );
      return;
    }
    const failed = events?.find(
      e => e.type === 'error' || e.type === 'failed' || e.result === 'failed',
    );
    set({
      error:
        serverText(failed, 'message') ||
        say(on ? 'master_start_failed' : 'master_stop_failed'),
    });
  } catch (e) {
    set({
      error: say(on ? 'master_enable_error' : 'master_disable_error', {
        error: text(e),
      }),
    });
  }
}

/** Puts the phone's signal where it is now into the draft. */
export async function capture(side: Side) {
  const { viewAddress: address, capturing } = get();
  if (capturing) return;
  const seen = mutation;
  set({ capturing: side, error: '' });
  try {
    const { value, sampleCount = 0 } = await captureSignal(side, address);
    if (seen !== mutation) return;
    if (typeof value !== 'number') throw new Error(say('capture_invalid'));
    set(s => ({
      captured: side,
      captures: {
        ...s.captures,
        [address]: { ...s.captures[address], [side]: { value, sampleCount } },
      },
    }));
    editPhone(address, { [side]: String(Math.round(value)) });
  } catch (e) {
    set({ error: text(e) });
  } finally {
    set({ capturing: null });
  }
}
