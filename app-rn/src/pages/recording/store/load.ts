// Shared: reads the Recording settings; a reload never takes away an unsaved edit.
import type { HeroView } from '@features/dashcam/RecHero';
import {
  recordingApi as api,
  type RecMode,
  type RecordingStatus,
  type UnifiedReply,
} from '@api/endpoints/recordingSettings';
import { clone, same } from '@lib/values';
import { clipMinutes, codecNotes } from '@features/dashcam/quality';
import { countClips } from '@features/dashcam/clipsToday';
import { REC_STATUS } from '../labelKeys';
import { tr } from '@i18n/useT';
import {
  set,
  get,
  hasUnsaved,
  type Config,
  type RecordingState,
  strengthOf,
  setConfig,
  rt,
  markChanged,
  WIDTHS,
} from './state';
import { loadTelemetry, loadAudio, loadLayout } from './live';
import { loadOem } from './oem';

/** updateFromStatus: the hero badge and Current State from /status recordingStatus. */
function heroFromStatus(rec: RecordingStatus): HeroView {
  const mode = rec.configuredMode || 'NONE';
  const isRecording = !!rec.isRecording;
  const modeActive =
    typeof rec.modeActive === 'boolean' ? rec.modeActive : isRecording;
  const pipelineRunning =
    typeof rec.pipelineRunning === 'boolean'
      ? rec.pipelineRunning
      : isRecording;
  const wedged = rec.wedged === true;
  const gear = rec.gear || 'P';
  const isProximity = mode === 'PROXIMITY_GUARD';
  const off = mode === 'NONE' || mode === 'UNKNOWN';
  const live =
    (isRecording && !wedged) ||
    (!isProximity && modeActive && pipelineRunning && !wedged);
  const driving = gear === 'D' || gear === 'S' || gear === 'M' || gear === 'N';
  const should =
    rec.accOn === true &&
    (mode === 'CONTINUOUS' || (mode === 'DRIVE_MODE' && driving));
  let state: HeroView['badge']['state'] = 'inactive';
  let s: (typeof REC_STATUS)[keyof typeof REC_STATUS] = REC_STATUS.idle;
  if (off) s = REC_STATUS.idle;
  else if (live) {
    state = 'active';
    s = REC_STATUS.recording;
  } else if (isProximity) s = REC_STATUS.armed;
  else if (should) {
    state = 'errored';
    s = REC_STATUS.problem;
  }
  return {
    off: off || state === 'errored',
    badge: { state, text: tr(s.badge) },
    state: tr(s.state),
  };
}

async function loadQuality(reload: boolean) {
  const data = await api.quality();
  if (!data || !data.success) return;
  set(codecNotes(data.codecAvailability, data.recordingCodecRuntime));
  const s = get();
  const ts = data.lastModified || 0;
  if (
    reload &&
    (hasUnsaved() || (!(ts > s.lastConfigTimestamp) && s.qualityLoaded))
  )
    return;
  const config: Config = {
    ...s.config,
    recordingQuality: data.recordingQuality || 'STANDARD',
    recordingCodec: data.recordingCodec || 'H264',
    cameraFps: data.cameraFps || 15,
    cameraFpsActual: data.cameraFpsActual || null,
    cameraFpsClampNote: data.cameraFpsClampNote || null,
    cameraFpsRequested: data.cameraFpsRequested || null,
    recordingQualityOptions: data.recordingQualityOptions || {},
    qualityOptionsByFps: data.qualityOptionsByFps || null,
    nativeResolution: data.nativeResolution || null,
  };
  if (typeof data.segmentDurationMinutes === 'number')
    config.segmentDurationMinutes = data.segmentDurationMinutes;
  set({
    config,
    lastConfigTimestamp: reload ? ts : data.lastModified || Date.now(),
    qualityLoaded: true,
    ...(reload ? { saved: clone(config) } : {}),
  });
}

function applyUnified(u: NonNullable<UnifiedReply['config']>, reload: boolean) {
  const s = get();
  const config = { ...s.config };
  const saved = s.saved ? { ...s.saved } : null;
  const keepEdits = reload && hasUnsaved();
  const rec = u.recording;
  if (!keepEdits) {
    if (rec && typeof rec.rectifyStrength === 'number') {
      const v =
        rec.rectifyStrength < 0 ? 0 : Math.min(100, rec.rectifyStrength);
      config.rectifyStrength = v;
      if (reload && saved) saved.rectifyStrength = v;
    } else if (!reload) config.rectifyStrength = 0;
    if (reload && rec && typeof rec.segmentDurationMinutes === 'number') {
      const d = clipMinutes(rec.segmentDurationMinutes);
      if (d !== config.segmentDurationMinutes) {
        config.segmentDurationMinutes = d;
        if (saved) saved.segmentDurationMinutes = d;
      }
    }
  }
  // Fisheye cards: the legacy slider is off on DiLink 4/5; the DiLink 5 one is for the Tang only.
  const mode = u.camera && u.camera.cameraMode;
  const vehicle = u.vehicle || {};
  const isTang =
    String(vehicle.modelId || '')
      .trim()
      .toLowerCase() === 'tang' && vehicle.modelSource !== 'unset';
  const cards: Partial<RecordingState> = {
    showRectify: !(mode === 'dilink4' || mode === 'dilink5'),
    showDl5: mode === 'dilink5' && isTang,
  };
  if (!reload) {
    const v = rec && rec.dilink5FisheyeStrength;
    cards.dl5Strength = strengthOf(typeof v === 'number' ? v : 0);
  }
  if (!keepEdits && u.proximityGuard) {
    const sv = u.proximityGuard;
    const c = config.proximityGuard;
    config.proximityGuard = {
      triggerLevel: sv.triggerLevel || c.triggerLevel || 'RED',
      preRecordSeconds: sv.preRecordSeconds || c.preRecordSeconds || 5,
      postRecordSeconds: sv.postRecordSeconds || c.postRecordSeconds || 10,
      blindSpotTrigger: sv.blindSpotTrigger === true,
    };
    if (reload && saved) saved.proximityGuard = clone(config.proximityGuard);
  }
  if (rec && !keepEdits) {
    const width = Number(rec.outputWidth) || 0;
    config.outputWidth = WIDTHS.includes(width) ? width : 0;
    if (reload && saved) saved.outputWidth = config.outputWidth;
  }
  cards.storageType = u.storage?.recordingsStorageType ?? null;
  if (!s.listAdvanced.busy)
    cards.listAdvanced = {
      on: u.recordings?.listAdvanced === true,
      busy: false,
    };
  if (!s.audioHold.busy)
    cards.audioHold = { on: rec?.audioHoldInPark === true, busy: false };
  set({ config, saved, ...cards });
}

/** Quality, then mode, then unified (unified's mode wins); a refresh never overwrites an edit. */
export async function loadConfig(reload: boolean) {
  const modeVersion = rt.modeWriteVersion;
  await loadQuality(reload);
  let mode: RecMode | null = null;
  const m = await api.mode();
  if (m && m.status === 'ok') {
    mode = m.mode || 'NONE';
    if (!reload) {
      setConfig({ recordingMode: mode });
      set({ modeLoaded: true });
    }
  }
  const u = await api.unified();
  if (u && u.success && u.config) {
    if (!reload) set({ unifiedLoaded: true });
    const rec = u.config.recording;
    const untouched = !rt.modeWrites && modeVersion === rt.modeWriteVersion;
    if (rec && untouched) set({ lastMode: rec.lastMode ?? null });
    if (rec && rec.mode) {
      mode = rec.mode;
      if (!reload) {
        setConfig({ recordingMode: mode });
        set({ modeLoaded: true });
      }
    }
    applyUnified(u.config, reload);
    if (reload && !hasUnsaved()) set({ unifiedLoaded: true });
  }
  if (reload && mode && !hasUnsaved() && modeVersion === rt.modeWriteVersion) {
    const recordingMode = mode;
    set(s => ({
      config: { ...s.config, recordingMode },
      saved: s.saved ? { ...s.saved, recordingMode } : null,
      modeLoaded: true,
    }));
  }
}

export async function reloadConfig() {
  if (hasUnsaved() || rt.modeWrites || !rt.alive) return;
  await loadConfig(true);
  await loadTelemetry();
  await loadAudio();
  await loadOem();
  await loadLayout();
  if (hasUnsaved() || rt.modeWrites || !rt.alive) return;
  set(s => ({ saved: clone(s.config) }));
  markChanged();
}

export async function loadEngine() {
  const c = (await api.engine())?.config;
  if (typeof c?.recordingEngineCpu !== 'boolean') return;
  const recordingEngine = c.recordingEngineCpu ? 'cpu' : 'gpu';
  if (!hasUnsaved())
    set(s => ({
      config: { ...s.config, recordingEngine },
      saved: s.saved && { ...s.saved, recordingEngine },
    }));
  set({
    engineNow: {
      active: c.recordingEngineActive ?? '',
      why: c.recordingEngineWhy ?? '',
    },
  });
}

export async function refreshCodecAvailability() {
  const data = await api.quality();
  if (data && data.success)
    set(codecNotes(data.codecAvailability, data.recordingCodecRuntime));
}

export async function refetchQualityOptions() {
  const data = await api.quality();
  if (!data) return;
  if (data.success)
    set(codecNotes(data.codecAvailability, data.recordingCodecRuntime));
  if (data.recordingQualityOptions)
    setConfig({
      recordingQualityOptions: data.recordingQualityOptions,
      qualityOptionsByFps: data.qualityOptionsByFps || null,
    });
}

/** Sentry clips are left out. */
export const today = countClips(['normal', 'proximity', 'replay'], {
  alive: () => rt.alive,
  show: (count, anyDashcam) =>
    set(s => ({ today: count, anyClips: anyDashcam ?? s.anyClips })),
});

export async function pollStatus() {
  const data = await api.status();
  if (!rt.alive || !data || !data.recordingStatus) return;
  const hero = heroFromStatus(data.recordingStatus);
  if (!same(hero, get().hero)) set({ hero });
  const live = {
    mode: data.recordingStatus.configuredMode || 'NONE',
    state: hero.badge.state,
  };
  if (!same(live, get().live)) set({ live });
}
