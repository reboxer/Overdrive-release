// Shared: the Surveillance settings page's state, ported from surveillance.js (SurvSettings): loading,
// polling, the status tile and the General tab's power and keep-alive switches. Apply-tab fields
// keep a saved baseline for the per-tab dirty check; immediate switches roll back on failure.
// Screens read state with useSurv(selector) and call the functions in `surv`.
import {
  postJson,
  survApi as api,
  WriteError,
  type AssistControl,
  type SurvConfigReply,
  type SurvStatus,
} from '@api/endpoints/surveillance';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import { loadParking } from '@features/parking/parkingStore';
import { clamp, clone, same } from '@lib/values';
import { countClips } from '@features/dashcam/clipsToday';
import { apply } from './survApply';
import { startDetection, tickDetection } from './survDetection';
import {
  fromUnified,
  refetchQualityOptions,
  startRecordingTabs,
  tickRecordingTabs,
} from './survRecording';
import {
  loadGeocoding,
  loadSchedule,
  refreshImpactStatus,
} from './survGeneral';
import {
  enqueue,
  get,
  hasUnsaved,
  initialSurv,
  latest,
  markChanged,
  quiet,
  rt,
  writeSnap,
  bump,
  saveField,
  saveSurv,
  set,
  setConfig,
  setPending,
  setSaved,
  write,
  type AccOffMode,
  type ArmMode,
  type Config,
  type OperatingMode,
  type TabId,
} from './survCore';

export {
  useSurv,
  isInert,
  ASSIST_CONTROLS,
  type TabId,
  type AccOffMode,
  type DeterrentAction,
} from './survCore';

// ---- reads ----

function fromReply(data: SurvConfigReply): Partial<Config> {
  const c = { ...data } as Partial<Config>;
  if (data.assistOff)
    c.assistOff = { ...get().config.assistOff, ...data.assistOff };
  return c;
}

function syncBluetooth(value: unknown, readVersion?: number) {
  if (typeof value !== 'boolean' || get().pending.bluetooth) return;
  if (
    readVersion !== undefined &&
    readVersion !== (rt.versions.bluetoothKeepAlive || 0)
  )
    return;
  if (get().config.bluetoothKeepAlive !== value)
    setConfig({ bluetoothKeepAlive: value });
  setSaved({ bluetoothKeepAlive: value });
}

function refreshBluetooth(): Promise<void> {
  if (get().pending.bluetooth) return Promise.resolve();
  if (rt.btRead) return rt.btRead;
  const version = rt.versions.bluetoothKeepAlive || 0;
  const read = api
    .config()
    .then(data => {
      if (data && data.success && data.config)
        syncBluetooth(data.config.bluetoothKeepAlive, version);
    })
    .then(() => {
      if (rt.btRead === read) rt.btRead = null;
    });
  rt.btRead = read;
  return read;
}

async function loadStorageType() {
  const data = await api.storage();
  if (data && data.success && !hasUnsaved())
    setConfig({
      surveillanceStorageType: data.surveillanceStorageType || 'INTERNAL',
    });
}

function refreshStorageType() {
  const now = Date.now();
  if (now - rt.storageReadAt < 2000) return;
  rt.storageReadAt = now;
  loadStorageType();
}

async function loadUnified() {
  const u = await api.unified();
  if (!u || !u.success || !u.config) return;
  const camera = u.config.camera || {};
  const lowPower =
    camera.surveillanceIdleThrottle === true ||
    u.config.oemDashcam?.idleThrottleWhenParked === true;
  set({ cameraMode: camera.cameraMode || null });
  setConfig({ lowPowerWhileParked: lowPower });
  fromUnified(u.config.recording, false);
}

/** Each tick: fisheye strength and clip length changed elsewhere (the dashcam page shares them). */
async function refreshUnifiedRecording() {
  const u = await api.unified();
  if (rt.alive && u && u.success && u.config)
    fromUnified(u.config.recording, true);
}

async function loadConfig(): Promise<boolean> {
  const data = await api.config();
  const loaded = !!(data && data.success && data.config);
  if (data && data.success && data.config) {
    setConfig(fromReply(data.config));
    rt.configStamp = data.config.lastModified || Date.now();
  }
  await Promise.all([loadStorageType(), loadUnified()]);
  return loaded;
}

async function reloadConfig() {
  if (!get().hydrated) {
    const loaded = await loadConfig();
    if (!rt.alive || !loaded) return;
    set(s => ({ saved: clone(s.config), hydrated: true, failed: false }));
    refetchQualityOptions();
    markChanged();
    return;
  }
  if (hasUnsaved()) {
    await refreshBluetooth();
    return;
  }
  const btVersion = rt.versions.bluetoothKeepAlive || 0;
  const snap = writeSnap();
  const data = await api.config();
  if (!rt.alive || !data || !data.success || !data.config) return;
  syncBluetooth(data.config.bluetoothKeepAlive, btVersion);
  // Every tick, not only when the timestamp moves: changes made elsewhere show up within 10 s.
  if (hasUnsaved() || get().pending.bluetooth || !quiet(snap)) return;
  const bt = get().config.bluetoothKeepAlive;
  const next = {
    ...get().config,
    ...fromReply(data.config),
    bluetoothKeepAlive: bt,
  };
  rt.configStamp = data.config.lastModified || rt.configStamp;
  if (same(next, get().config)) return;
  setConfig(next);
  refetchQualityOptions();
  set(s => ({ saved: clone(s.config) }));
  markChanged();
}

const today = countClips(['sentry'], {
  alive: () => rt.alive,
  show: todayText => set({ todayText }),
});

function fromStatus(status: SurvStatus) {
  syncBluetooth(status.bluetoothKeepAlive);
  let stateText: string;
  let stateSafe = false;
  if (status.safeZoneSuppressed || status.inSafeZone) {
    stateText = status.safeZoneName
      ? tr('surveillance.state_safe_zone_named', { name: status.safeZoneName })
      : tr('surveillance.state_safe_zone');
    stateSafe = true;
  } else
    stateText = status.gpuSurveillance
      ? tr('surveillance.state_active')
      : tr('common.idle');
  const s = get();
  if (s.stateText !== stateText || s.stateSafe !== stateSafe)
    set({ stateText, stateSafe });
}

async function pollStatus() {
  const data = await api.status();
  if (rt.alive && data) fromStatus(data);
}

// ---- toggles with extra steps ----

async function readEnabled(): Promise<boolean | null> {
  const data = await api.config();
  const v =
    data && data.success === true && data.config ? data.config.enabled : null;
  return typeof v === 'boolean' ? v : null;
}

function applyEnabled(enabled: boolean, deferred: boolean) {
  setConfig({ enabled });
  setSaved({ enabled });
  markChanged();
  const msg = deferred
    ? enabled
      ? tr('surveillance.enabled_deferred')
      : tr('surveillance.disabled_deferred')
    : enabled
    ? tr('surveillance.enabled')
    : tr('surveillance.disabled');
  showToast(msg, 'success');
}

async function toggleSurveillance(enabled: boolean) {
  const s = get();
  if (!s.hydrated || !s.saved || s.pending.enabled) return;
  setPending({ enabled: true });
  try {
    const body = await enqueue(() =>
      postJson<{ deferred?: boolean }>(
        enabled ? '/api/surveillance/enable' : '/api/surveillance/disable',
        {},
        tr('surveillance.toggle_failed'),
      ),
    );
    applyEnabled(enabled, !!body.deferred);
  } catch (e) {
    // No readable reply: the car may still have switched, so read it back.
    const actual =
      e instanceof WriteError && e.unconfirmed ? await readEnabled() : null;
    if (actual === enabled) applyEnabled(enabled, false);
    else {
      if (actual !== null) {
        setConfig({ enabled: actual });
        setSaved({ enabled: actual });
      }
      showToast(
        (e instanceof Error && e.message) || tr('surveillance.toggle_failed'),
        'error',
      );
    }
  } finally {
    setPending({ enabled: false });
  }
}

async function toggleKeepUsbPower(on: boolean) {
  const c = get().config;
  const previousOn = c.keepUsbPowerOnAccOff !== false;
  const storage = c.surveillanceStorageType || 'INTERNAL';
  const wakeOnly = c.keepUsbPowerControl === 'android_wake_only';
  const okMsg = wakeOnly
    ? on
      ? tr('surveillance.keep_usb_wake_saved_on')
      : tr('surveillance.keep_usb_wake_saved_off')
    : on
    ? tr('surveillance.keep_usb_saved_on')
    : tr('surveillance.keep_usb_saved_off');
  // The SD card shares the USB rail: turning USB power off moves surveillance to Internal storage.
  if (!on && (storage === 'SD_CARD' || storage === 'USB')) {
    const ok = await confirmDialog({
      title: tr('surveillance.usb_off_confirm_title'),
      body: tr('surveillance.usb_off_confirm_body'),
      confirmLabel: tr('surveillance.usb_off_confirm_ok'),
      cancelLabel: tr('common.cancel'),
    });
    if (!ok) return;
    setConfig({ surveillanceStorageType: 'INTERNAL' });
    const done = await saveField(
      'keepUsbPowerOnAccOff',
      false,
      async () => {
        await write('/api/surveillance/config', {
          keepUsbPowerOnAccOff: false,
        });
        try {
          await write('/api/settings/storage', {
            surveillanceStorageType: 'INTERNAL',
          });
        } catch (e) {
          try {
            await write('/api/surveillance/config', {
              keepUsbPowerOnAccOff: previousOn,
            });
          } catch {}
          throw e;
        }
      },
      {
        ok: tr('surveillance.usb_off_switched_internal'),
        fail: tr('surveillance.keep_usb_save_failed'),
      },
    );
    if (done) {
      setSaved({ surveillanceStorageType: 'INTERNAL' });
      loadStorageType();
    } else setConfig({ surveillanceStorageType: storage });
    return;
  }
  saveSurv('keepUsbPowerOnAccOff', on, {
    ok: okMsg,
    fail: tr('surveillance.keep_usb_save_failed'),
  });
}

function setAssistLocal(control: AssistControl, on: boolean) {
  setConfig({ assistOff: { ...get().config.assistOff, [control]: on } });
}

async function toggleAssistOff(control: AssistControl, on: boolean) {
  const previous = get().config.assistOff[control] === true;
  if (on) {
    const drive = control === 'whileDriving';
    const name = drive
      ? tr('surveillance.assist_off_while_driving')
      : tr(`surveillance.assist_off_${control}`);
    let body = `${name}. ${
      drive
        ? tr('surveillance.assist_off_while_driving_confirm_body')
        : tr('surveillance.assist_off_confirm_body')
    }`;
    if (control === 'cpd') body += ` ${tr('surveillance.assist_off_cpd_desc')}`;
    const ok = await confirmDialog({
      title: drive
        ? tr('surveillance.assist_off_while_driving_confirm_title')
        : tr('surveillance.assist_off_confirm_title'),
      body,
      confirmLabel: tr('surveillance.assist_off_confirm_ok'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok) return;
  }
  const key = `assistOff.${control}`;
  const version = bump(key);
  setAssistLocal(control, on);
  enqueue(() =>
    write('/api/surveillance/config', { assistOff: { [control]: on } }),
  ).then(
    () => {
      const saved = get().saved;
      if (saved) setSaved({ assistOff: { ...saved.assistOff, [control]: on } });
      if (!latest(key, version)) return;
      setAssistLocal(control, on);
      showToast(
        on
          ? tr('surveillance.assist_off_saved_on')
          : tr('surveillance.assist_off_saved_off'),
        'success',
      );
    },
    () => {
      if (!latest(key, version)) return;
      const saved = get().saved;
      const back =
        saved && typeof saved.assistOff[control] === 'boolean'
          ? saved.assistOff[control]
          : previous;
      setAssistLocal(control, back);
      showToast(tr('surveillance.assist_off_save_failed'), 'error');
    },
  );
}

function toggleBluetooth(requested: boolean) {
  const s = get();
  if (!s.hydrated || s.pending.bluetooth) return;
  const previous = s.config.bluetoothKeepAlive === true;
  const version = bump('bluetoothKeepAlive');
  setPending({ bluetooth: true });
  setConfig({ bluetoothKeepAlive: requested });
  enqueue(() =>
    write<{ config?: { bluetoothKeepAlive?: boolean } }>(
      '/api/surveillance/config',
      {
        bluetoothKeepAlive: requested,
      },
    ),
  ).then(
    data => {
      if (!latest('bluetoothKeepAlive', version)) return;
      const value =
        data.config && typeof data.config.bluetoothKeepAlive === 'boolean'
          ? data.config.bluetoothKeepAlive
          : requested;
      setPending({ bluetooth: false });
      syncBluetooth(value);
      showToast(
        value
          ? tr('surveillance.bluetooth_keepalive_saved_on')
          : tr('surveillance.bluetooth_keepalive_saved_off'),
        'success',
      );
    },
    () => {
      if (!latest('bluetoothKeepAlive', version)) return;
      const saved = get().saved;
      const back =
        saved && typeof saved.bluetoothKeepAlive === 'boolean'
          ? saved.bluetoothKeepAlive
          : previous;
      setPending({ bluetooth: false });
      syncBluetooth(back);
      showToast(tr('surveillance.bluetooth_keepalive_save_failed'), 'error');
    },
  );
}

async function toggleDi5ParkedKeepAlive(on: boolean) {
  if (on) {
    const ok = await confirmDialog({
      title: tr('surveillance.di5_parked_keepalive_confirm_title'),
      body: tr('surveillance.di5_parked_keepalive_confirm_body'),
      confirmLabel: tr('surveillance.di5_parked_keepalive_confirm_ok'),
      cancelLabel: tr('common.cancel'),
    });
    if (!ok) return;
  }
  saveSurv('di5ParkedKeepAlive', on, {
    ok: on
      ? tr('surveillance.di5_parked_keepalive_saved_on')
      : tr('surveillance.di5_parked_keepalive_saved_off'),
    fail: tr('surveillance.di5_parked_keepalive_save_failed'),
  });
}

// ---- actions ----

export const surv = {
  /** Called by each screen that shows the page; the first one loads and starts polling. */
  async start() {
    rt.users++;
    if (rt.users > 1) return;
    rt.alive = true;
    rt.versions = {};
    set(initialSurv());
    rt.intervals.push(startDetection());
    const loaded = await loadConfig();
    if (!rt.alive) return;
    set({ failed: !loaded });
    await Promise.all([
      today.load(),
      loadGeocoding(),
      loadSchedule(),
      loadParking(),
      startRecordingTabs(),
    ]);
    if (!rt.alive) return;
    set(s => ({ saved: clone(s.config), hydrated: loaded }));
    markChanged();
    rt.intervals.push(
      setInterval(() => {
        reloadConfig();
        refreshStorageType();
        tickRecordingTabs();
        refreshUnifiedRecording();
        loadSchedule();
        loadParking();
        loadGeocoding();
        tickDetection();
        today.tick();
      }, 10000),
    );
    pollStatus();
    rt.intervals.push(setInterval(pollStatus, 3000));
    refreshImpactStatus();
    rt.intervals.push(setInterval(refreshImpactStatus, 5000));
  },

  stop() {
    rt.users = Math.max(0, rt.users - 1);
    if (rt.users > 0) return;
    rt.alive = false;
    rt.intervals.forEach(clearInterval);
    rt.intervals = [];
    today.stop();
  },

  setTab(tab: TabId) {
    set({ activeTab: tab });
    markChanged();
  },

  toggleSurveillance,

  setOperatingMode(mode: OperatingMode) {
    if (get().config.operatingMode === mode) return;
    saveSurv('operatingMode', mode, {
      ok:
        mode === 'onOnly'
          ? tr('surveillance.operating_mode_saved_on_only')
          : tr('surveillance.operating_mode_saved_on_off'),
      fail: tr('surveillance.operating_mode_save_failed'),
    });
  },
  setArmMode(mode: ArmMode) {
    if (get().config.armMode === mode) return;
    saveSurv('armMode', mode, {
      ok:
        mode === 'power'
          ? tr('surveillance.arm_saved_power')
          : tr('surveillance.arm_saved_lock'),
      fail: tr('surveillance.arm_save_failed'),
    });
  },
  setAccOffMode(mode: AccOffMode) {
    if (get().config.accOffMode === mode) return;
    saveSurv('accOffMode', mode, {
      ok:
        mode === 'continuous'
          ? tr('surveillance.accoff_saved_continuous')
          : tr('surveillance.accoff_saved_smart'),
      fail: tr('surveillance.accoff_save_failed'),
    });
  },

  toggleKeepUsbPower,
  toggleMobileDataKeepAlive(on: boolean) {
    saveSurv('mobileDataKeepAlive', on, {
      ok: on
        ? tr('surveillance.mobile_data_keepalive_saved_on')
        : tr('surveillance.mobile_data_keepalive_saved_off'),
      fail: tr('surveillance.mobile_data_keepalive_save_failed'),
    });
  },
  toggleBluetooth,
  toggleDi5CloudKeepAlive(on: boolean) {
    saveSurv('di5CloudKeepAlive', on, {
      ok: on
        ? tr('surveillance.di5_cloud_keepalive_saved_on')
        : tr('surveillance.di5_cloud_keepalive_saved_off'),
      fail: tr('surveillance.di5_cloud_keepalive_save_failed'),
    });
  },
  toggleDi5ParkedKeepAlive,
  toggleAssistOff,

  toggleLowPowerMode(on: boolean) {
    const previous = get().config.lowPowerWhileParked === true;
    saveField(
      'lowPowerWhileParked',
      on,
      async () => {
        await write('/api/settings/unified', {
          section: 'camera',
          data: { surveillanceIdleThrottle: on },
        });
        try {
          await write('/api/settings/unified', {
            section: 'oemDashcam',
            data: { idleThrottleWhenParked: on },
          });
        } catch (e) {
          try {
            await write('/api/settings/unified', {
              section: 'camera',
              data: { surveillanceIdleThrottle: previous },
            });
          } catch {}
          throw e;
        }
      },
      {
        ok: on
          ? tr('surveillance.low_power_saved_on')
          : tr('surveillance.low_power_saved_off'),
        fail: tr('surveillance.low_power_save_failed'),
      },
    );
  },

  /** Drag preview of the cutoff; nothing is saved until release. */
  previewLowSocCutoff(v: number) {
    setConfig({ lowSocCutoffPercent: v });
  },
  saveLowSocCutoff(value: number) {
    const v = clamp(Math.round(value) || 0, 0, 30);
    saveSurv('lowSocCutoffPercent', v, {
      fail: tr('surveillance.low_soc_cutoff_save_failed'),
      useError: true,
    });
  },

  apply,
};
