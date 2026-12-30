// Browser: web push on this device: permission, what is muted, and the other devices.
import { create } from 'zustand';
import {
  getPushDevices,
  getPushMeta,
  savePushPreferences,
  testPush,
  unsubscribePush,
  type NotifCategory,
  type PushDevice,
  type Severity,
} from '@api/endpoints/notification';
import { tr } from '@i18n/useT';
import {
  disablePush,
  enablePush,
  ownDeviceId,
  pushPermission,
  type PushPermission,
} from '@platform/pushNotifications';
import { confirm } from '@components/dialog/dialog';
import { setBanner, type Banner } from '../notifPage';

interface PushState {
  permission: PushPermission | null;
  categories: 'loading' | 'not_ready' | 'failed' | NotifCategory[];
  devices: PushDevice[];
  /** This browser's row; null while it isn't subscribed. */
  me: string | null;
  /** null until this device's own choices are read. */
  muted: string[] | null;
  minSeverity: Severity;
  busy: boolean;
  /** The car was asked whether it knows this browser. */
  loaded: boolean;
}

export const usePush = create<PushState>(() => ({
  permission: null,
  categories: 'loading',
  devices: [],
  me: null,
  muted: null,
  minSeverity: 'info',
  busy: false,
  loaded: false,
}));
const { getState: get, setState: set } = usePush;

const say = (kind: Banner['kind'], key: string, vars?: object) =>
  setBanner({ kind, text: tr(`notif.${key}`, { ...vars }) });

/** What fetch throws when the car can't be reached at all. */
const offline = (e: unknown) =>
  e instanceof TypeError || /Failed to fetch|NetworkError/i.test(String(e));

function report(e: unknown, key: string, vars?: object) {
  if (offline(e)) say('error', 'tunnel_unreachable');
  else say('error', key, vars);
}
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function loadDevices() {
  try {
    const devices = await getPushDevices();
    if (!devices) return;
    // The browser may not have handed over its worker yet right after enabling.
    const me = (await ownDeviceId()) ?? get().me;
    const own = devices.find(d => d.id === me);
    set({
      devices,
      me: own ? own.id : get().me,
      ...(own && {
        muted: own.mutedCategories ?? [],
        minSeverity: own.minSeverity ?? 'info',
      }),
    });
  } catch (e) {
    // The page works without the list.
    if (!offline(e)) return;
    say('error', 'tunnel_unreachable');
  }
}

export const loadPush = () => readPush().finally(() => set({ loaded: true }));

async function readPush() {
  set({ permission: await pushPermission() });
  try {
    const { ok, status, data } = await getPushMeta();
    if (status === 503) return set({ categories: 'not_ready' });
    if (!ok) throw new Error(`HTTP ${status}`);
    set({ categories: data?.categories ?? [] });
  } catch (e) {
    set({ categories: 'failed' });
    return report(e, 'categories_load_error', { error: errorText(e) });
  }
  await loadDevices();
}

/** One button at a time. */
async function busy(work: () => Promise<void>) {
  if (get().busy) return;
  setBanner(null);
  set({ busy: true });
  await work().finally(() => set({ busy: false }));
}

const WHY = {
  denied: 'perm_denied',
  default: 'perm_default',
  no_key: 'backend_not_ready',
  unreachable: 'backend_not_ready',
  register_failed: 'register_failed',
} as const;

export const enable = () =>
  busy(async () => {
    try {
      const r = await enablePush();
      if ('reason' in r) {
        if (r.reason === 'refused')
          say('error', 'subscribe_browser_error', { error: r.error });
        else if (offline(r.error)) say('error', 'tunnel_unreachable');
        else say('error', WHY[r.reason]);
      } else {
        set({ me: r.id });
        await loadDevices();
        say('ok', 'enable_success');
      }
    } catch (e) {
      if (errorText(e) === 'subscribe-timeout') say('error', 'register_failed');
      else say('error', 'enable_failed', { error: errorText(e) });
    }
    set({ permission: await pushPermission() });
  });

async function forgetThisDevice() {
  await disablePush();
  set({ me: null, muted: null, minSeverity: 'info' });
  set({ permission: await pushPermission() });
  await loadDevices();
}

export const disable = () =>
  busy(async () => {
    try {
      await forgetThisDevice();
      say('ok', 'disabled_on_device');
    } catch (e) {
      say('error', 'disable_failed', { error: errorText(e) });
    }
  });

export const sendTest = () =>
  busy(async () => {
    try {
      const { ok, status } = await testPush(get().me);
      if (status === 503) say('warn', 'backend_not_initialized');
      else if (!ok) say('error', 'test_failed_http', { status });
      else say('ok', 'test_sent');
    } catch (e) {
      report(e, 'test_failed', { error: errorText(e) });
    }
  });

/** Before the choices are read, a category shows as the car starts a new device. */
export const isMuted = (c: NotifCategory, muted: string[] | null) =>
  muted ? muted.includes(c.id) : c.defaultEnabled === false;

/** A failed save takes the change back, unless a newer one came after it. */
async function savePreference<K extends 'muted' | 'minSeverity'>(
  field: K,
  value: PushState[K],
  change: Parameters<typeof savePushPreferences>[1],
) {
  const { me, [field]: before } = get();
  if (!me) return say('warn', 'enable_first');
  set({ [field]: value } as Pick<PushState, K>);
  let failed: unknown;
  try {
    if (await savePushPreferences(me, change)) return;
  } catch (e) {
    failed = e;
  }
  if (get()[field] === value) set({ [field]: before } as Pick<PushState, K>);
  report(failed, 'save_pref_failed');
}

export function setMuted(c: NotifCategory, mute: boolean) {
  const { muted } = get();
  if (!muted) return;
  const mutedCategories = mute
    ? [...muted, c.id]
    : muted.filter(id => id !== c.id);
  savePreference('muted', mutedCategories, { mutedCategories });
}

export const setMinSeverity = (minSeverity: Severity) =>
  savePreference('minSeverity', minSeverity, { minSeverity });

export async function removeDevice(d: PushDevice) {
  const own = d.id === get().me;
  const ok = await confirm({
    title: tr(own ? 'notif.device_remove_this' : 'notif.device_remove'),
    message: tr('notif.remove_device_confirm'),
    confirmLabel: tr(own ? 'notif.device_remove_this' : 'notif.device_remove'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  await busy(async () => {
    try {
      if (own) return await forgetThisDevice();
      if (!(await unsubscribePush({ id: d.id })))
        return say('error', 'remove_device_failed');
      await loadDevices();
      say('ok', 'remove_device_tombstoned');
    } catch (e) {
      report(e, 'remove_device_failed');
    }
  });
}
