// Shared: Proximity's live status and the rules being edited. While the page is shown and Proximity is on, each
// request waits in the car until something changes; when off, a slow refresh keeps the Bluetooth badge right.
import { useEffect } from 'react';
import { create } from 'zustand';
import { dropReads, readAgain } from '@api/queries';
import { useInFront } from '@hooks/useInFront';
import { useRead } from '@hooks/useRead';
import { useUiMode } from '@hooks/uiMode';
import {
  captureSignal,
  getPairedDevices,
  getProximity,
  getSafeZones,
  ProximityError,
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
  withConsent,
  type AdvancedKept,
  type Draft,
  type DraftPhone,
} from './proximityDraft';
import { isBroken } from './simple/facts';
import { signalFor, signalProof } from './view/phones';

export interface Sample {
  time: number;
  raw: number;
  filtered: number;
}
type Side = 'near' | 'away';
type Capture = { value: number; sampleCount: number };

export interface ProximityState {
  page: 'loading' | 'ready' | 'error';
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
  /** The paired phones couldn't be read. */
  devicesError: string;
  /** The last refresh failed. */
  offline: boolean;
  /** Why the car can't be read, when it said so itself. */
  reason: string;
  /** Saving, but only reading so far. */
  reading: boolean;
  /** It went off by itself: when it was turned on, or later. */
  stopped: '' | 'start' | 'stop';
  /** Since when it is on without anything listening; 0 while something does. */
  staleSince: number;
  /** The error by Save rules is only that it couldn't start. */
  startFailed: boolean;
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
  devicesError: '',
  offline: false,
  reason: '',
  reading: false,
  stopped: '',
  staleSince: 0,
  startFailed: false,
}));
const { getState: get, setState: set } = useProximity;

export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : String(e);

const newInterface = () => useUiMode.getState().newInterface;

const carReason = (e: unknown) =>
  e instanceof ProximityError && e.status ? e.message : '';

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

/** Someone in the car hears the phones, or the key when that is all there is. */
const listening = (status: ProximityStatus) =>
  !isBroken(
    status,
    supports(status, 'bluetooth') &&
      phonesOf(status.savedConfig ?? status.config).some(p => p.enabled),
  );

/** The car's own reason when it didn't apply something. */
export const failureText = ({ events }: ProximityStatus) =>
  serverText(
    events?.find(
      e => e.type === 'error' || e.type === 'failed' || e.result === 'failed',
    ),
    'message',
  );

/** force: the rules on screen become the car's, also when they were being edited. */
export function accept(status: ProximityStatus, force: boolean) {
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
    offline: false,
    reason: '',
    stopped: config.enabled ? '' : s.stopped,
    staleSince:
      config.enabled && !listening(status) ? s.staleSince || Date.now() : 0,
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
const LIVE = ['proximity', 'live'];

/** One status; while Proximity is on, the car answers once something changes. */
async function readLive(signal: AbortSignal) {
  const seen = mutation;
  const { status } = get();
  const live = !!status?.config?.enabled;
  const request = new AbortController();
  const stop = () => request.abort();
  signal.addEventListener('abort', stop);
  const limit = setTimeout(stop, ANSWER_LIMIT);
  try {
    const next = await getProximity(
      live ? status?.sequence : undefined,
      request.signal,
    );
    if (signal.aborted) return;
    if (seen === mutation) accept(next, false);
    const on = !!get().status?.config?.enabled;
    set({ failures: 0, stream: on ? 'live' : 'off' });
  } catch (e) {
    // Left, or stopped by a save.
    if (signal.aborted || seen !== mutation) return;
    set(s => ({
      failures: s.failures + 1,
      reason: carReason(e),
      page: s.status ? s.page : 'error',
      stream: s.status?.config?.enabled ? 'reconnecting' : 'unavailable',
      error: s.status ? s.error : errorText(e),
    }));
  } finally {
    clearTimeout(limit);
    signal.removeEventListener('abort', stop);
  }
}

function nextRead() {
  const { failures, status } = get();
  if (failures) return Math.min(10000, 1500 * failures);
  return status?.config?.enabled ? 250 : 10000;
}

/** Live while the page is on screen. */
export function useProximityLive() {
  const front = useInFront();
  useRead(LIVE, readLive, { every: nextRead, off: !front });
  useRead(['proximity', 'zones'], loadZones);
  useRead(['proximity', 'devices'], readDevices);
  useEffect(() => {
    if (!front) return;
    return () => {
      if (get().stream !== 'off') set({ stream: 'paused' });
    };
  }, [front]);
}

export function retryProximity() {
  set({ page: 'loading', error: '' });
  readAgain(['proximity']);
}

export function readDevices(): Promise<void> {
  return getPairedDevices().then(
    devices => set({ devices, devicesError: '' }),
    e => {
      set(s => ({
        devices: s.devices ?? [],
        devicesError: errorText(e),
        // "Add a phone" says it there.
        error: newInterface() ? s.error : errorText(e),
      }));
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

/** One status now; the new interface says on its own line that it failed. */
export async function readStatus(): Promise<void> {
  const seen = mutation;
  try {
    const status = await getProximity();
    if (seen === mutation) accept(status, false);
  } catch (e) {
    if (seen !== mutation) return;
    set(s => ({
      error: newInterface() ? s.error : errorText(e),
      stream: 'unavailable',
      offline: true,
      reason: carReason(e),
    }));
  }
}

export async function refreshProximity(): Promise<void> {
  if (get().refreshing) return;
  set({ refreshing: true, error: '' });
  await Promise.all([readStatus(), readDevices(), loadZones()]);
  set({ refreshing: false });
}

// ---- Editing ----

export function edit(change: Partial<Draft> | ((d: Draft) => Partial<Draft>)) {
  set(s => {
    if (!s.draft || s.saving) return s;
    const patch = typeof change === 'function' ? change(s.draft) : change;
    const draft = withConsent({ ...s.draft, ...patch });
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
export async function send(
  config: ProximityConfig,
  force: boolean,
): Promise<ProximityStatus> {
  set({ saving: true });
  mutation++;
  await dropReads(LIVE);
  try {
    const status = await saveProximity(config);
    mutation++;
    accept(status, force);
    return status;
  } finally {
    set({ saving: false });
    readAgain(LIVE);
  }
}

/** The page scrolls to the locations when this returns 'zones'. */
export async function saveRules(): Promise<'zones' | void> {
  const s = get();
  if (!s.draft || !s.status || s.saving) return;
  set({ saveError: '', error: '', startFailed: false });
  try {
    const rules = configOf(s.draft, s.status, keptNow(s), s.viewAddress);
    const status = await send(rules, true);
    set({ dirty: false, kept: null, saveNote: 'saved', zonesMissing: false });
    if (rules.enabled && !status.config?.enabled) {
      // Save is far below the top of the page: the reason goes beside it too.
      const why = failureText(status) || say('master_start_failed');
      set({ error: why, saveError: why, startFailed: true });
    } else showToast(say('rules_saved'), 'success');
  } catch (e) {
    const zones = e instanceof DraftError && e.zones;
    set({
      dirty: true,
      saveNote: 'failed',
      saveError: errorText(e),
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
        value: errorText(e),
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
      set({ error: errorText(e), zonesMissing: zones });
      return zones ? 'zones' : undefined;
    }
  }
  try {
    const status = await send(change, false);
    const { config, runtime } = status;
    if (!!config?.enabled === on) {
      set(x => ({
        stream: on ? 'live' : 'off',
        // Only that reason is out of date now; a failed save keeps its own.
        ...(on && x.startFailed && { saveError: '', startFailed: false }),
      }));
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
    set({
      error:
        failureText(status) ||
        say(on ? 'master_start_failed' : 'master_stop_failed'),
    });
  } catch (e) {
    set({
      error: say(on ? 'master_enable_error' : 'master_disable_error', {
        error: errorText(e),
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
    set({ error: errorText(e) });
  } finally {
    set({ capturing: null });
  }
}
