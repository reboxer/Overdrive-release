// Shared: the Recording settings page's state, ported from recording.js (RecSettings) and oem-dashcam-settings.js.
// What waits for Apply keeps its saved value for the unsaved mark of each tab.
import type { HeroView } from '@features/dashcam/RecHero';
import { create } from 'zustand';
import {
  writeJson,
  type Codec,
  type OemMode,
  type ProximityGuard,
  type RecMode,
  type Tier,
  type TierEstimate,
} from '@api/endpoints/recordingSettings';
import { showToast } from '@platform/toast';
import { clone, same, clamp } from '@lib/values';
import { makeQueue } from '@lib/queue';
import { oemAtFirst, type OemState } from '@features/dashcam/oemDashcam';
import { REC_STATUS } from '../labelKeys';
import { savedTab } from '@hooks/savedTab';
import { tr } from '@i18n/useT';

export type TabId = 'capture' | 'quality' | 'oem';

export interface Config {
  recordingQuality: Tier;
  recordingCodec: Codec;
  cameraFps: number;
  cameraFpsActual: number | null;
  cameraFpsClampNote: string | null;
  cameraFpsRequested: number | null;
  recordingQualityOptions: Record<string, TierEstimate>;
  qualityOptionsByFps: Record<string, Record<string, TierEstimate>> | null;
  nativeResolution: string | null;
  recordingMode: RecMode;
  proximityGuard: ProximityGuard;
  oemRecordingMode: OemMode;
  oemFpsMode: 'follow' | 'fixed';
  oemFps: number;
  oemProximityIdle: boolean;
  rectifyStrength: number;
  segmentDurationMinutes: number;
  /** Car-on recordings; 0 is the camera's own size. */
  outputWidth: number;
  /** What builds the recording; null until the car says. */
  recordingEngine: 'gpu' | 'cpu' | null;
}

export interface RecordingState {
  config: Config;
  /** The last saved values (Apply-tab baseline); null until the first load. */
  saved: Config | null;
  dirty: Record<TabId, boolean>;
  activeTab: TabId;
  saving: boolean;
  hydrated: boolean;
  qualityLoaded: boolean;
  unifiedLoaded: boolean;
  modeLoaded: boolean;
  lastConfigTimestamp: number;
  codecNote: string | null;
  runtimeNote: string | null;
  showRectify: boolean;
  showDl5: boolean;
  dl5Strength: number;
  /** Clips made today; null when the car can't count them. */
  today: number | null;
  /** There are dashcam clips at all. */
  anyClips: boolean;
  /** What the car is doing, and in which mode. */
  live: { mode: string; state: HeroView['badge']['state'] };
  lastMode: RecMode | null;
  storageType: string | null;
  engineNow: { active: string; why: string };
  /** Switches of the shared settings that save at once; null until known. */
  listAdvanced: { on: boolean | null; busy: boolean };
  audioHold: { on: boolean | null; busy: boolean };
  hero: HeroView;
  telemetry: {
    enabled: boolean;
    oemEnabled: boolean;
    catalog: { key: string }[] | null;
    fields: Record<string, string[]>;
    busy: boolean;
    oemBusy: boolean;
    /** `${flow}:${key}` of chips whose save is on its way. */
    fieldBusy: string[];
  };
  audio: { enabled: boolean; busy: boolean };
  geo: {
    enabled: boolean;
    allowOnline: boolean;
    /** The start position goes into the video file. */
    embedLocation: boolean;
    url: string;
    busy: boolean;
    loaded: boolean;
  };
  layout: {
    layout: 'standard' | 'dashcam';
    useWindshield: boolean;
    windshieldAvailable: boolean;
    pending: boolean;
  };
  nativeDvr: { state: string | null; busy: boolean; loaded: boolean };
  oem: OemState & {
    fpsLoaded: boolean;
    followN: number | null;
    followP: number | null;
  };
}

export const TAB_FIELDS: Record<TabId, (keyof Config)[]> = {
  capture: ['recordingMode', 'proximityGuard'],
  quality: [
    'recordingQuality',
    'recordingCodec',
    'cameraFps',
    'rectifyStrength',
    'segmentDurationMinutes',
    'outputWidth',
    'recordingEngine',
  ],
  oem: ['oemRecordingMode', 'oemFpsMode', 'oemFps', 'oemProximityIdle'],
};

export const TABS = Object.keys(TAB_FIELDS) as TabId[];

export function initial(): RecordingState {
  return {
    config: {
      recordingQuality: 'STANDARD',
      recordingCodec: 'H264',
      cameraFps: 15,
      cameraFpsActual: null,
      cameraFpsClampNote: null,
      cameraFpsRequested: null,
      recordingQualityOptions: {},
      qualityOptionsByFps: null,
      nativeResolution: null,
      recordingMode: 'NONE',
      proximityGuard: {
        triggerLevel: 'RED',
        preRecordSeconds: 5,
        postRecordSeconds: 10,
        blindSpotTrigger: false,
      },
      oemRecordingMode: 'off',
      oemFpsMode: 'fixed',
      oemFps: 30,
      oemProximityIdle: false,
      rectifyStrength: 0,
      segmentDurationMinutes: 2,
      outputWidth: 0,
      recordingEngine: null,
    },
    saved: null,
    dirty: { capture: false, quality: false, oem: false },
    activeTab: savedTab('recording', TABS),
    saving: false,
    hydrated: false,
    qualityLoaded: false,
    unifiedLoaded: false,
    modeLoaded: false,
    lastConfigTimestamp: 0,
    codecNote: null,
    runtimeNote: null,
    showRectify: true,
    showDl5: false,
    dl5Strength: 0,
    today: 0,
    anyClips: false,
    live: { mode: '', state: 'inactive' },
    lastMode: null,
    storageType: null,
    engineNow: { active: '', why: '' },
    listAdvanced: { on: null, busy: false },
    audioHold: { on: null, busy: false },
    hero: {
      off: true,
      badge: { state: 'inactive', text: tr(REC_STATUS.idle.badge) },
      state: tr(REC_STATUS.idle.state),
    },
    telemetry: {
      enabled: false,
      oemEnabled: false,
      catalog: null,
      fields: { accOn: [], surveillance: [], oemDashcam: [] },
      busy: false,
      oemBusy: false,
      fieldBusy: [],
    },
    audio: { enabled: false, busy: false },
    geo: {
      enabled: false,
      allowOnline: false,
      embedLocation: false,
      url: '',
      busy: false,
      loaded: false,
    },
    layout: {
      layout: 'standard',
      useWindshield: false,
      windshieldAvailable: false,
      pending: false,
    },
    nativeDvr: { state: null, busy: false, loaded: false },
    oem: { ...oemAtFirst(), fpsLoaded: false, followN: null, followP: null },
  };
}

export const useRecording = create<RecordingState>()(() => initial());

export const get = useRecording.getState;

export const set = useRecording.setState;

type Section =
  | 'telemetry'
  | 'audio'
  | 'listAdvanced'
  | 'audioHold'
  | 'geo'
  | 'layout'
  | 'nativeDvr'
  | 'oem';

export function merge<K extends Section>(
  key: K,
  p: Partial<RecordingState[K]>,
) {
  set(
    s => ({ [key]: { ...s[key], ...p } } as unknown as Partial<RecordingState>),
  );
}

export function setConfig(p: Partial<Config>) {
  set(s => ({ config: { ...s.config, ...p } }));
}

export const hasUnsaved = () => {
  const d = get().dirty;
  return d.capture || d.quality || d.oem;
};

export const tabLoaded = (tab: TabId) => {
  const s = get();
  if (tab === 'quality') return s.qualityLoaded && s.unifiedLoaded;
  if (tab === 'capture') return s.unifiedLoaded && s.modeLoaded;
  return true;
};

/** Bookkeeping that is not shown: timers, write versions against stale reads, load tokens. */
export const rt = {
  users: 0,
  alive: false,
  notLoadedToastAt: null as number | null,
  telemetryWriteVersion: 0,
  telemetryInFlight: 0,
  audioWritesPending: 0,
  audioWriteVersion: 0,
  geoWritesPending: 0,
  geoWriteVersion: 0,
  layoutWriteVersion: 0,
  modeWrites: 0,
  modeWriteVersion: 0,
  rectifyDebounce: null as ReturnType<typeof setTimeout> | null,
  dl5Debounce: null as ReturnType<typeof setTimeout> | null,
  oemLoadToken: 0,
};

export const WIDTHS = [0, 1920, 1600, 1280, 960];

/** Writes go out one at a time. */
export const enqueue = makeQueue();

export const post = <R extends object>(path: string, body: unknown) =>
  enqueue(() => writeJson<R>(path, body));

export function toastNotLoaded() {
  const now = Date.now();
  if (rt.notLoadedToastAt != null && Math.abs(now - rt.notLoadedToastAt) < 3000)
    return;
  rt.notLoadedToastAt = now;
  showToast(tr('recording.settings_not_loaded'), 'error');
}

export const strengthOf = (v: number) =>
  clamp(Math.round(Number(v)) || 0, 0, 100);

/** Recomputes each tab's unsaved state; an edit on a tab whose values never arrived is put back. */
export function markChanged() {
  const s = get();
  const dirty = { capture: false, quality: false, oem: false };
  let config = s.config;
  if (s.saved) {
    const saved = s.saved;
    TABS.forEach(tab => {
      dirty[tab] = TAB_FIELDS[tab].some(k => !same(config[k], saved[k]));
    });
    let refused = false;
    TABS.forEach(tab => {
      if (!dirty[tab] || tabLoaded(tab)) return;
      const back: Partial<Config> = {};
      TAB_FIELDS[tab].forEach(k =>
        Object.assign(back, { [k]: clone(saved[k]) }),
      );
      config = { ...config, ...back };
      dirty[tab] = false;
      refused = true;
    });
    if (refused) toastNotLoaded();
  }
  set({ dirty, config });
}
