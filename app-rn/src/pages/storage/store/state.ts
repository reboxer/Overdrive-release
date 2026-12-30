// Shared: the Storage page's state (storage.js): picks that wait for Apply beside what the car has saved.
import { create } from 'zustand';
import type {
  BudgetVolume,
  CdrReply,
  StorageType,
  TripStorage,
} from '@api/endpoints/externalStorage';
import { makeQueue } from '@lib/queue';
import { tr } from '@i18n/useT';

export type Section = 'surveillance' | 'recordings' | 'trips';

export interface Picks {
  surveillanceStorageType: StorageType;
  surveillanceLimitMb: number;
  recordingsStorageType: StorageType;
  recordingsLimitMb: number;
  tripsStorageType: StorageType;
  tripsLimitMb: number;
}

export const FIELDS: Record<Section, [keyof Picks, keyof Picks]> = {
  surveillance: ['surveillanceStorageType', 'surveillanceLimitMb'],
  recordings: ['recordingsStorageType', 'recordingsLimitMb'],
  trips: ['tripsStorageType', 'tripsLimitMb'],
};

export const SECTIONS = Object.keys(FIELDS) as Section[];

interface Volumes {
  sdCardAvailable: boolean;
  sdCardPath: string;
  sdCardFreeSpace: number;
  sdCardTotalSpace: number;
  usbAvailable: boolean;
  usbFreeSpace: number;
  usbTotalSpace: number;
  internalFreeSpace: number;
  internalTotalSpace: number;
  maxLimitMb: number;
  maxLimitMbSdCard: number;
  maxLimitMbUsb: number;
}

export interface CdrState {
  ready: boolean;
  enabled: boolean;
  reservedSpaceMb: number;
  protectedHours: number;
  minFilesKeep: number;
  info: CdrReply | null;
  togglePending: boolean;
  cleanupPending: boolean;
  writesPending: number;
  /** A slider save is waiting for its debounce. */
  saveQueued: boolean;
}

export interface StorageState {
  config: Picks;
  saved: Partial<Picks>;
  loaded: { settings: boolean; trips: boolean };
  /** The first read of where clips go failed, and what the car said. */
  settingsFailed: boolean;
  settingsError: string;
  hydrated: boolean;
  applying: boolean;
  /** A choice of the new interface is being asked about or saved. */
  simpleBusy: boolean;
  volumes: Volumes;
  survInfo: { activeType: StorageType | null; path: string };
  recInfo: {
    activeType: StorageType | null;
    path: string;
    effectiveLimitMb: number;
  };
  tripMeta: TripStorage | null;
  tripUsage: {
    usedMb: number;
    unit: string;
    count: number;
    path: string;
  } | null;
  stats: {
    sentryBytes: number;
    sentryFormatted: string;
    recBytes: number;
    warming: { done: number; total: number } | null;
    byVolume: Partial<Record<StorageType, Record<string, number>>> | null;
  } | null;
  budget: BudgetVolume[];
  keepUsbPowerOnAccOff: boolean;
  usbPowerKnown: boolean;
  /** Sentry works while the car is parked. */
  sentryParks: boolean;
  /** The power setting only keeps the head unit awake on this car. */
  wakeOnly: boolean;
  sdRestart: { supported: boolean; on: boolean; pending: boolean };
  cdr: CdrState;
  sd: {
    eligible: boolean;
    checking: boolean;
    retryable: boolean;
    polling: boolean;
    eligibility: string;
    status: string;
    stopDvr: boolean;
  };
  recover: { running: boolean; result: string | null };
}

export function initial(): StorageState {
  return {
    config: {
      surveillanceStorageType: 'INTERNAL',
      surveillanceLimitMb: 500,
      recordingsStorageType: 'INTERNAL',
      recordingsLimitMb: 500,
      tripsStorageType: 'INTERNAL',
      tripsLimitMb: 500,
    },
    saved: {},
    loaded: { settings: false, trips: false },
    settingsFailed: false,
    settingsError: '',
    hydrated: false,
    applying: false,
    simpleBusy: false,
    volumes: {
      sdCardAvailable: false,
      sdCardPath: '',
      sdCardFreeSpace: 0,
      sdCardTotalSpace: 0,
      usbAvailable: false,
      usbFreeSpace: 0,
      usbTotalSpace: 0,
      internalFreeSpace: 0,
      internalTotalSpace: 0,
      maxLimitMb: 100000,
      maxLimitMbSdCard: 100000,
      maxLimitMbUsb: 100000,
    },
    survInfo: { activeType: null, path: '' },
    recInfo: { activeType: null, path: '', effectiveLimitMb: 0 },
    tripMeta: null,
    tripUsage: null,
    stats: null,
    budget: [],
    keepUsbPowerOnAccOff: true,
    usbPowerKnown: false,
    sentryParks: false,
    wakeOnly: false,
    sdRestart: { supported: false, on: false, pending: false },
    cdr: {
      ready: false,
      enabled: false,
      reservedSpaceMb: 2000,
      protectedHours: 24,
      minFilesKeep: 10,
      info: null,
      togglePending: false,
      cleanupPending: false,
      writesPending: 0,
      saveQueued: false,
    },
    sd: {
      eligible: false,
      checking: false,
      retryable: false,
      polling: false,
      eligibility: '',
      status: '',
      stopDvr: false,
    },
    recover: { running: false, result: null },
  };
}

export const useStorage = create<StorageState>(() => initial());

export const get = useStorage.getState;

export const set = useStorage.setState;

export const patchCdr = (p: Partial<CdrState>) =>
  set(s => ({ cdr: { ...s.cdr, ...p } }));

export const patchSd = (p: Partial<StorageState['sd']>) =>
  set(s => ({ sd: { ...s.sd, ...p } }));

export const sectionLoaded = (s: StorageState, section: Section) =>
  section === 'trips' ? s.loaded.trips : s.loaded.settings;

export function isDirty(s: StorageState, section: Section): boolean {
  if (!sectionLoaded(s, section)) return false;
  return FIELDS[section].some(k => s.config[k] !== s.saved[k]);
}

export const anyDirty = (s: StorageState) =>
  SECTIONS.some(section => isDirty(s, section));

export function maxFor(s: StorageState, section: Section, type: StorageType) {
  if (section === 'trips') {
    const m = s.tripMeta;
    if (!m) return 100000;
    if (type === 'SD_CARD') return m.maxLimitMbSdCard || 100000;
    if (type === 'USB') return m.maxLimitMbUsb || 100000;
    return m.maxLimitMbInternal || m.maxLimitMb || 100000;
  }
  if (type === 'SD_CARD') return s.volumes.maxLimitMbSdCard;
  if (type === 'USB') return s.volumes.maxLimitMbUsb;
  return s.volumes.maxLimitMb;
}

/** Surveillance can't write to SD/USB while parked when the USB power rail sleeps. */
export function usbOffTitle(s: StorageState): string | null {
  if (s.keepUsbPowerOnAccOff !== false) return null;
  return tr('surveillance.storage_blocked_usb_off');
}

/** The factory dashcam card shows while a category is (or is being set) on the SD card. */
export function cdrWanted(s: StorageState): boolean {
  const c = s.config;
  return (
    (s.loaded.settings &&
      s.volumes.sdCardAvailable &&
      (c.surveillanceStorageType === 'SD_CARD' ||
        c.recordingsStorageType === 'SD_CARD')) ||
    (s.loaded.trips && c.tripsStorageType === 'SD_CARD')
  );
}

/** Bookkeeping that is not shown. */
export const rt = {
  alive: false,
  /** Counts Applies: a read that started before one is outdated. */
  applyVersion: 0,
  /** The clip index is being built: read again, later each time. */
  warmingTimer: null as ReturnType<typeof setTimeout> | null,
  warmingAttempt: 0,
  indexDown: false,
  statsSkip: 0,
  sdCheckedKey: null as string | null,
  sdSeq: 0,
  sdPollTimer: null as ReturnType<typeof setTimeout> | null,
  cdrTimer: null as ReturnType<typeof setTimeout> | null,
  cdrDirty: {} as Partial<
    Record<'reservedSpaceMb' | 'protectedHours' | 'minFilesKeep', number>
  >,
  cdrWriteVersion: 0,
  cdrLoading: null as Promise<boolean> | null,
  cdrShown: false,
};

/** Writes go out one at a time. */
export const enqueue = makeQueue();

export function commit(section: Section, config = get().config) {
  const saved = { ...get().saved };
  for (const k of FIELDS[section])
    (saved as Record<string, unknown>)[k] = config[k];
  set({ saved });
}

export function revert(section: Section) {
  const s = get();
  const config = { ...s.config };
  for (const k of FIELDS[section])
    if (s.saved[k] !== undefined)
      (config as Record<string, unknown>)[k] = s.saved[k];
  set({ config });
}
