// Shared: reads where clips go and how much there is.
import {
  storageApi as api,
  type SettingsStorageReply,
  type TripStorage,
} from '@api/endpoints/externalStorage';
import { useUiMode } from '@hooks/uiMode';
import { formatSize } from '@lib/storageFormat';
import {
  rt,
  type Section,
  get,
  sectionLoaded,
  isDirty,
  FIELDS,
  type Picks,
  set,
  commit,
  cdrWanted,
  patchSd,
} from './state';
import { loadCdr, syncCdr } from './cdr';
import { checkSdFormat } from './sdCheck';

const readSeq: Record<string, number> = {};

/** GET + apply; only the newest read of an endpoint lands. */
async function read<T>(
  name: string,
  fetcher: () => Promise<{ data: T | null }>,
  apply: (data: T, version: number) => boolean,
): Promise<boolean> {
  const seq = (readSeq[name] ?? 0) + 1;
  readSeq[name] = seq;
  const version = rt.applyVersion;
  try {
    const { data } = await fetcher();
    if (!rt.alive || seq !== readSeq[name] || !data) return false;
    return apply(data, version);
  } catch {
    return false;
  }
}

/** A read adopts server picks only for a clean section with no Apply since it started. */
function canAdopt(section: Section, version: number) {
  const s = get();
  if (!sectionLoaded(s, section)) return true;
  return version === rt.applyVersion && !s.applying && !isDirty(s, section);
}

function applySettings(data: SettingsStorageReply, version: number) {
  if (!data.success) {
    set({
      settingsError: (data.code !== 'car_unreachable' && data.error) || '',
    });
    return false;
  }
  for (const section of ['surveillance', 'recordings'] as Section[]) {
    if (!canAdopt(section, version)) continue;
    const [typeKey, limitKey] = FIELDS[section];
    const config = {
      ...get().config,
      [typeKey]: (data as Record<string, unknown>)[typeKey] || 'INTERNAL',
      [limitKey]:
        typeof (data as Record<string, unknown>)[limitKey] === 'number'
          ? (data as Record<string, number>)[limitKey]
          : 500,
    } as Picks;
    set({ config });
    commit(section, config);
  }
  const saved = get().saved;
  set(s => ({
    loaded: { ...s.loaded, settings: true },
    survInfo: {
      activeType:
        data.surveillanceStorageTypeActive ??
        saved.surveillanceStorageType ??
        null,
      path: data.surveillancePath || '',
    },
    recInfo: {
      activeType:
        data.recordingsStorageTypeActive ?? saved.recordingsStorageType ?? null,
      path: data.recordingsPath || '',
      effectiveLimitMb: data.recordingsEffectiveLimitMb || 0,
    },
    volumes: {
      sdCardAvailable: !!data.sdCardAvailable,
      sdCardPath: data.sdCardPath || '',
      sdCardFreeSpace: data.sdCardFreeSpace || 0,
      sdCardTotalSpace: data.sdCardTotalSpace || 0,
      usbAvailable: !!data.usbAvailable,
      usbFreeSpace: data.usbFreeSpace || 0,
      usbTotalSpace: data.usbTotalSpace || 0,
      internalFreeSpace: data.internalFreeSpace || 0,
      internalTotalSpace: data.internalTotalSpace || 0,
      maxLimitMb: data.maxLimitMb || 100000,
      maxLimitMbSdCard: data.maxLimitMbSdCard || 100000,
      maxLimitMbUsb: data.maxLimitMbUsb || 100000,
    },
    budget: data.storageBudget || [],
    sdRestart: {
      ...s.sdRestart,
      supported: !!data.sdStuckRestartSupported,
      ...(!s.sdRestart.pending && { on: !!data.sdStuckRestart }),
    },
  }));
  afterVolumes();
  return true;
}

function applyTrips(data: { storage?: TripStorage }, version: number) {
  const st = data.storage;
  if (!st) return false;
  if (canAdopt('trips', version)) {
    const config = {
      ...get().config,
      tripsStorageType: st.storageType || 'INTERNAL',
      tripsLimitMb: typeof st.limitMb === 'number' ? st.limitMb : 500,
    };
    set({ config, tripMeta: st });
    commit('trips', config);
  }
  set(s => ({
    loaded: { ...s.loaded, trips: true },
    tripUsage: {
      usedMb: Number(st.usedMb) || 0,
      unit: st.usedUnit || 'MB',
      count: st.tripsCount || 0,
      path: st.storagePath || '',
    },
    volumes: s.loaded.settings
      ? s.volumes
      : {
          ...s.volumes,
          sdCardAvailable: !!st.sdCardAvailable,
          usbAvailable: !!st.usbAvailable,
          sdCardFreeSpace: st.sdCardFreeSpace || 0,
          sdCardTotalSpace: st.sdCardTotalSpace || 0,
          usbFreeSpace: st.usbFreeSpace || 0,
          usbTotalSpace: st.usbTotalSpace || 0,
        },
    budget: st.storageBudget ?? s.budget,
  }));
  afterVolumes();
  return true;
}

export async function loadSettings() {
  const ok = await read('settings', api.settings, applySettings);
  if (!ok && rt.alive && !get().loaded.settings) set({ settingsFailed: true });
  return ok;
}

export const loadTrips = () => read('trips', api.trips, applyTrips);

export function loadKeepUsbPower() {
  return read('survConfig', api.survConfig, data => {
    if (!data.success || !data.config) return false;
    const c = data.config;
    set({
      keepUsbPowerOnAccOff: c.keepUsbPowerOnAccOff !== false,
      usbPowerKnown: true,
      sentryParks: c.enabled !== false && c.operatingMode !== 'onOnly',
      wakeOnly: c.keepUsbPowerControl === 'android_wake_only',
    });
    return true;
  });
}

export function loadStats(): Promise<boolean> {
  // Sizes per place only for the bar of the new interface.
  const volumes = useUiMode.getState().newInterface;
  return read(
    'stats',
    () => api.stats(volumes),
    data => {
      if (data.indexUnavailable) {
        rt.indexDown = true;
        if (rt.warmingTimer) clearTimeout(rt.warmingTimer);
        rt.warmingTimer = null;
        rt.warmingAttempt = 0;
        set({ stats: null });
        return true;
      }
      if (!data.success) return false;
      rt.indexDown = false;
      const t = data.byType;
      const sentry = t
        ? t.sentry ?? {}
        : { bytes: data.sentrySize, bytesFormatted: data.sentrySizeFormatted };
      const bytes = (x?: { bytes?: number }) => x?.bytes || 0;
      const sentryBytes = bytes(sentry);
      const ws = data.indexState;
      set({
        stats: {
          sentryBytes,
          sentryFormatted:
            sentry.bytes != null
              ? formatSize(sentryBytes)
              : sentry.bytesFormatted || formatSize(0),
          // The recordings quota holds cam_*/dvr_* + replay_* + proximity_*.
          recBytes: t
            ? bytes(t.normal) + bytes(t.replay) + bytes(t.proximity)
            : (data.normalSize || 0) +
              (data.replaySize || 0) +
              (data.proximitySize || 0),
          byVolume: data.byVolume ?? null,
          warming: ws?.warming
            ? { done: ws.done || 0, total: ws.total || 0 }
            : null,
        },
      });
      if (rt.warmingTimer) clearTimeout(rt.warmingTimer);
      rt.warmingTimer = null;
      if (ws?.warming) {
        const delay = Math.min(
          2000 * 2 ** Math.min(rt.warmingAttempt, 8),
          10000,
        );
        rt.warmingAttempt++;
        rt.warmingTimer = setTimeout(() => {
          rt.warmingTimer = null;
          loadStats().catch(() => {});
        }, delay);
      } else rt.warmingAttempt = 0;
      return true;
    },
  );
}

export function tick() {
  const quiet = () => {};
  loadSettings().catch(quiet);
  loadTrips().catch(quiet);
  rt.statsSkip++;
  if (!rt.indexDown || rt.statsSkip % 3 === 0) loadStats().catch(quiet);
  if (cdrWanted(get())) loadCdr(true).catch(quiet);
  // The new interface says where a parked Sentry saves.
  if (useUiMode.getState().newInterface) loadKeepUsbPower().catch(quiet);
}

/** After a volume read: SD eligibility for a new card, and the dashcam card's first read. */
export function afterVolumes() {
  const s = get();
  const known = s.loaded.settings || s.loaded.trips;
  const v = s.volumes;
  const key = v.sdCardAvailable
    ? `present:${v.sdCardPath}:${v.sdCardTotalSpace}`
    : 'absent';
  if (known && key !== rt.sdCheckedKey && !s.sd.polling) {
    rt.sdSeq++;
    patchSd({ eligible: false, checking: false, retryable: false });
    rt.sdCheckedKey = key;
    checkSdFormat();
  }
  syncCdr();
}
