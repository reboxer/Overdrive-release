// Shared: the Surveillance page's zustand store and the helpers its action files share: the write
// queue, per-field write versions against stale reads, the per-tab dirty check, and saveField for
// switches that save at once and roll back on failure (surveillance.js _writeJson /
// _nextImmediateWrite / markChanged).
import { create } from 'zustand';
import {
  postJson,
  type AssistControl,
  type SurvConfigReply,
} from '@api/endpoints/surveillance';
import { showToast } from '@platform/toast';
import { savedTab } from '@hooks/savedTab';
import { tr } from '@i18n/useT';
import { same } from '@lib/values';
import { makeQueue } from '@lib/queue';

export type TabId = 'general' | 'detection' | 'recording' | 'oem';
export type OperatingMode = 'onAndOff' | 'onOnly';
export type ArmMode = 'lock' | 'power';
export type AccOffMode = 'smart' | 'continuous';
export type AssistOff = Record<AssistControl, boolean> & {
  dmsMode: 'all' | 'distraction';
};

export interface Config extends SurvConfigReply {
  enabled: boolean;
  operatingMode: OperatingMode;
  armMode: ArmMode;
  accOffMode: AccOffMode;
  keepUsbPowerOnAccOff: boolean;
  keepUsbPowerControl: string;
  mobileDataKeepAlive: boolean;
  bluetoothKeepAlive: boolean;
  di5CloudKeepAlive: boolean;
  di5ParkedKeepAlive: boolean;
  assistOff: AssistOff;
  lowPowerWhileParked: boolean;
  lowSocCutoffPercent: number;
  surveillanceStorageType: string;
  screenDeterrentEnabled: boolean;
  screenDeterrentDurationSeconds: number;
  screenDeterrentMessage: string;
  screenDeterrentTrigger: 'any' | 'person' | 'person_or_vehicle';
  screenDeterrentZone: 'follow' | DetectionZone;
  screenDeterrentMaxSessionSeconds: number;
  screenDeterrentCooldownSeconds: number;
  screenDeterrentHasImage: boolean;
  screenDeterrentImagePath: string;
  screenDeterrentAssetType: string;
  deterrentAction: DeterrentAction;
  deterrentTrigger: 'any' | 'person' | 'person_or_vehicle';
  deterrentZone: 'follow' | 'close' | 'normal' | 'extended';
  deterrentScheduleEnabled: boolean;
  deterrentScheduleStartMin: number;
  deterrentScheduleEndMin: number;
  impactDetection: boolean;
  impactSensitivity: 'low' | 'medium' | 'high';
  impactDeterrentAction: DeterrentAction;
  environmentPreset: string;
  sensitivityLevel: number;
  detectionZone: DetectionZone;
  loiteringTime: number;
  approachTrigger: number;
  criticalDwell: number;
  shadowFilter: number;
  cameraFront: boolean;
  cameraRight: boolean;
  cameraLeft: boolean;
  cameraRear: boolean;
  quadrantOverrides: Record<
    string,
    { sensitivityLevel?: number; detectionZone?: DetectionZone }
  >;
  detectPerson: boolean;
  detectCar: boolean;
  detectBike: boolean;
  detectAnimal: boolean;
  motionHeatmap: boolean;
  filterDebugLog: boolean;
  discardEmptyBrightMotionEvents: boolean;
  discardEmptyMotionAtNight: boolean;
  motionSalienceEnabled: boolean;
  preRecordSeconds: number;
  postRecordSeconds: number;
  surveillanceQuality: string;
  recordingCodec: string;
  surveillanceCameraFps: number;
  rectifyStrength: number;
  segmentDurationMinutes: number;
  oemSurveillanceMode: 'off' | 'continuous' | 'smart';
}

export type DetectionZone = 'close' | 'normal' | 'extended';

export type DeterrentAction = 'silent' | 'flash_lights' | 'find_car';

export interface ScheduleRule {
  days: number[];
  startHour: number;
  startMin: number;
  endHour: number;
  endMin: number;
}

export interface SurvState {
  config: Config;
  /** The last saved values (Apply-tab baseline); null until the first load. */
  saved: Config | null;
  dirty: Record<TabId, boolean>;
  activeTab: TabId;
  saving: boolean;
  hydrated: boolean;
  /** The settings couldn't be read: locked until a later try succeeds. */
  failed: boolean;
  /** camera.cameraMode from the unified settings (dilink4 / dilink5 / ...). */
  cameraMode: string | null;
  /** Events today; null when the car can't count them. */
  today: number | null;
  /** What Sentry is doing, from /status. */
  live: { watching: boolean; paused: boolean; zone?: string };
  /** The driving settings that Sentry's own follow until they are set. */
  driving: {
    quality?: string;
    fps: number;
    layout: string;
    windshield: boolean;
  } | null;
  /** Hero "Status" line from /status; `safe` paints it in the secondary colour. */
  stateText: string;
  stateSafe: boolean;
  /** Switches whose save is on its way (they stay disabled meanwhile). */
  pending: { enabled: boolean; bluetooth: boolean };
  /** ScheduleEditor: its own copy with its own Save button. */
  schedule: {
    loaded: boolean;
    enabled: boolean;
    rules: ScheduleRule[];
    /** Badge after the last load or save (the switch alone shows "Editing"). */
    savedEnabled: boolean;
    savedJson: string | null;
    saving: boolean;
  };
  /** Place tagging for sentry events (/api/settings/geocoding surveillance + advanced). */
  geo: {
    enabled: boolean;
    allowOnline: boolean;
    /** Where an event starts goes into the video file. */
    embedLocation: boolean;
    url: string;
    busy: boolean;
    loaded: boolean;
  };
  impactStatus: string;
  /** Bumped when the deterrent asset changes, so the preview reloads. */
  assetRev: number;
  /** Theme download buttons: label state per file. */
  themes: Record<string, 'busy' | 'ok' | 'fail'>;
}

export const TAB_FIELDS: Record<TabId, string[]> = {
  general: [
    'enabled',
    'scheduleEnabled',
    'scheduleRules',
    'deterrentAction',
    'deterrentCooldownSeconds',
  ],
  detection: [
    'environmentPreset',
    'sensitivityLevel',
    'detectionZone',
    'loiteringTime',
    'approachTrigger',
    'criticalDwell',
    'shadowFilter',
    'cameraFront',
    'cameraRight',
    'cameraLeft',
    'cameraRear',
    'quadrantOverrides',
    'detectPerson',
    'detectCar',
    'detectBike',
    'detectAnimal',
    'aiConfidence',
    'minObjectSize',
    'flashImmunity',
    'motionHeatmap',
    'filterDebugLog',
    'discardEmptyBrightMotionEvents',
    'discardEmptyMotionAtNight',
    'motionSalienceEnabled',
  ],
  recording: [
    'preRecordSeconds',
    'postRecordSeconds',
    'surveillanceQuality',
    'recordingCodec',
    'surveillanceCameraFps',
    'rectifyStrength',
    'segmentDurationMinutes',
  ],
  oem: ['oemSurveillanceMode'],
};
const TABS = Object.keys(TAB_FIELDS) as TabId[];

function initial(): SurvState {
  return {
    config: {
      enabled: false,
      operatingMode: 'onAndOff',
      armMode: 'lock',
      accOffMode: 'smart',
      keepUsbPowerOnAccOff: true,
      keepUsbPowerControl: 'vehicle_power',
      mobileDataKeepAlive: false,
      bluetoothKeepAlive: false,
      di5CloudKeepAlive: false,
      di5CloudKeepAliveSupported: false,
      di5CloudKeepAliveCloudReady: false,
      di5ParkedKeepAlive: false,
      assistOff: {
        cpd: false,
        lda: false,
        elka: false,
        dms: false,
        slw: false,
        chime: false,
        whileDriving: false,
        dmsMode: 'all',
      },
      assistOffAvailable: false,
      assistOffDmsAvailable: false,
      lowPowerWhileParked: false,
      lowSocCutoffPercent: 10,
      surveillanceStorageType: 'INTERNAL',
      screenDeterrentEnabled: false,
      screenDeterrentDurationSeconds: 8,
      screenDeterrentMessage: '',
      screenDeterrentTrigger: 'any',
      screenDeterrentZone: 'follow',
      screenDeterrentMaxSessionSeconds: 0,
      screenDeterrentCooldownSeconds: 0,
      screenDeterrentHasImage: false,
      screenDeterrentImagePath: '',
      screenDeterrentAssetType: '',
      deterrentAction: 'silent',
      deterrentTrigger: 'any',
      deterrentZone: 'follow',
      deterrentScheduleEnabled: false,
      deterrentScheduleStartMin: 1200,
      deterrentScheduleEndMin: 360,
      impactDetection: false,
      impactSensitivity: 'medium',
      impactDeterrentAction: 'silent',
      environmentPreset: 'outdoor',
      sensitivityLevel: 3,
      detectionZone: 'normal',
      loiteringTime: 3,
      approachTrigger: 2,
      criticalDwell: 0,
      shadowFilter: 2,
      cameraFront: true,
      cameraRight: true,
      cameraLeft: true,
      cameraRear: true,
      quadrantOverrides: {},
      detectPerson: true,
      detectCar: true,
      detectBike: true,
      detectAnimal: false,
      motionHeatmap: false,
      filterDebugLog: false,
      discardEmptyBrightMotionEvents: false,
      discardEmptyMotionAtNight: false,
      motionSalienceEnabled: false,
      preRecordSeconds: 5,
      postRecordSeconds: 10,
      surveillanceQuality: 'STANDARD',
      recordingCodec: 'H264',
      surveillanceCameraFps: 15,
      rectifyStrength: 0,
      segmentDurationMinutes: 2,
      oemSurveillanceMode: 'off',
    },
    saved: null,
    dirty: { general: false, detection: false, recording: false, oem: false },
    activeTab: savedTab('surveillance', Object.keys(TAB_FIELDS) as TabId[]),
    saving: false,
    hydrated: false,
    failed: false,
    cameraMode: null,
    today: 0,
    live: { watching: false, paused: false },
    driving: null,
    stateText: tr('common.idle'),
    stateSafe: false,
    pending: { enabled: false, bluetooth: false },
    schedule: {
      loaded: false,
      enabled: false,
      rules: [],
      savedEnabled: false,
      savedJson: null,
      saving: false,
    },
    geo: {
      enabled: false,
      allowOnline: false,
      embedLocation: false,
      url: '',
      busy: false,
      loaded: false,
    },
    impactStatus: '',
    assetRev: 0,
    themes: {},
  };
}

export const initialSurv = initial;
export const useSurv = create<SurvState>()(() => initial());

export const get = useSurv.getState;
export const set = useSurv.setState;
export const setConfig = (p: Partial<Config>) =>
  set(s => ({ config: { ...s.config, ...p } }));
export const setSaved = (p: Partial<Config>) =>
  set(s => (s.saved ? { saved: { ...s.saved, ...p } } : {}));
export const setPending = (p: Partial<SurvState['pending']>) =>
  set(s => ({ pending: { ...s.pending, ...p } }));
export const hasUnsaved = () => TABS.some(tab => get().dirty[tab]);

/** Bookkeeping that is not shown: timers, write versions against stale reads. */
export const rt = {
  users: 0,
  alive: false,
  versions: {} as Record<string, number>,
  btRead: null as Promise<void> | null,
  configStamp: 0,
  storageReadAt: 0,
  geoWrites: 0,
  geoVersion: 0,
  messageTimer: null as ReturnType<typeof setTimeout> | null,
  scheduleSeq: 0,
  scheduleOk: 0,
  /** Writes queued or on their way; reloads wait for them. */
  inFlight: 0,
};

const queue = makeQueue();
/** Writes go out one at a time. */
export function enqueue<R>(task: () => Promise<R>): Promise<R> {
  rt.inFlight++;
  return queue(task).finally(() => rt.inFlight--);
}

/** True when nothing is being written and no field changed since `snap` (from writeSnap). */
export const writeSnap = () => JSON.stringify(rt.versions);
export const quiet = (snap: string) =>
  rt.inFlight === 0 && snap === JSON.stringify(rt.versions);
export const write = <R extends object = object>(path: string, body: unknown) =>
  postJson<R>(path, body, tr('surveillance.request_rejected'));

export const bump = (key: string) =>
  (rt.versions[key] = (rt.versions[key] || 0) + 1);
export const latest = (key: string, version: number) =>
  rt.versions[key] === version;

/** Operating mode On Only: the parked settings don't apply, so they are dimmed and locked. */
export const isInert = (c: Config) => c.operatingMode === 'onOnly';

// ---- dirty tracking ----

export function markChanged() {
  const s = get();
  const dirty = {
    general: false,
    detection: false,
    recording: false,
    oem: false,
  };
  const saved = s.saved;
  if (saved) {
    const cfg = s.config as Record<string, unknown>;
    const base = saved as Record<string, unknown>;
    TABS.forEach(tab => {
      dirty[tab] = TAB_FIELDS[tab].some(k => !same(cfg[k], base[k]));
    });
  }
  if (!same(dirty, s.dirty)) set({ dirty });
}

// ---- immediate saves ----

interface SaveMsgs {
  ok?: string;
  fail: string;
  /** Toast the reply's error instead of `fail` when there is one. */
  useError?: boolean;
}

/** Saves one field at once; the newest write wins and a failure puts the saved value back. */
export function saveField<K extends keyof Config>(
  key: K,
  value: Config[K],
  task: () => Promise<unknown>,
  msgs: SaveMsgs,
  versionKey: string = key as string,
): Promise<boolean> {
  const prev = get().config[key];
  const version = bump(versionKey);
  setConfig({ [key]: value } as Partial<Config>);
  return enqueue(task).then(
    () => {
      setSaved({ [key]: value } as Partial<Config>);
      if (!latest(versionKey, version)) return true;
      setConfig({ [key]: value } as Partial<Config>);
      markChanged();
      if (msgs.ok) showToast(msgs.ok, 'success');
      return true;
    },
    (e: unknown) => {
      if (!latest(versionKey, version)) return false;
      const saved = get().saved;
      const back = saved && saved[key] !== undefined ? saved[key] : prev;
      setConfig({ [key]: back } as Partial<Config>);
      markChanged();
      const err = e instanceof Error ? e.message : '';
      showToast(msgs.useError && err ? err : msgs.fail, 'error');
      return false;
    },
  );
}

export const saveSurv = <K extends keyof Config>(
  key: K,
  value: Config[K],
  msgs: SaveMsgs,
) =>
  saveField(
    key,
    value,
    () => write('/api/surveillance/config', { [key]: value }),
    msgs,
  );
