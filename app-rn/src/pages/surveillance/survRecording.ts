// Shared: the Recording and Dashcam tabs' actions (surveillance.js): the parked recording knobs
// saved by Apply, the layout, telemetry and status-indicator switches that save at once, and the
// OEM dashcam's parked mode with its pipeline status and the native DVR switch.
import { create } from 'zustand';
import { apiPost, apiTry } from '@api/client';
import {
  recordingApi,
  writeJson,
  type OemConfigReply,
  type OemMode,
  type QualityReply,
  type TierEstimate,
} from '@api/endpoints/recordingSettings';
import { showToast } from '@platform/toast';
import { tr } from '@i18n/useT';
import { clamp, same } from '@lib/values';
import { clipMinutes, codecNotes } from '@features/dashcam/quality';
import {
  followOem,
  oemAtFirst,
  oemMode,
  switchNativeDvr,
  type OemState,
} from '@features/dashcam/oemDashcam';
import { registerApply } from './survApply';
import {
  get,
  hasUnsaved,
  markChanged,
  rt,
  setConfig,
  setSaved,
  write,
  type Config,
} from './survCore';

type Layout = 'standard' | 'dashcam';
type SurvQuality = QualityReply & {
  surveillanceQuality?: string;
  surveillanceCameraFps?: number;
  surveillanceQualityOptions?: Record<string, TierEstimate>;
};
type OverlayKey = 'cameraVisible' | 'replayVisible' | 'tripVisible';
type OverlaySlider = 'chipOpacity' | 'iconOpacity' | 'iconSizeDp';
interface OverlaySettings {
  cameraVisible: boolean;
  replayVisible: boolean;
  tripVisible: boolean;
  chipOpacity: number;
  iconOpacity: number;
  iconSizeDp: number;
}

export interface RecState {
  opts: Record<string, TierEstimate>;
  byFps: Record<string, Record<string, TierEstimate>> | null;
  fpsActual: number | null;
  fpsRequested: number | null;
  codecNote: string | null;
  runtimeNote: string | null;
  layout: {
    loaded: boolean;
    layout: Layout;
    useWindshield: boolean;
    windshieldAvailable: boolean;
    pending: boolean;
  };
  overlay: {
    s: OverlaySettings | null;
    busy: boolean;
    /** Slider positions (opacity sliders show transparency, like the page). */
    pos: Record<OverlaySlider, number>;
  };
  tel: {
    enabled: boolean;
    catalog: { key: string; legacyDefault?: boolean }[] | null;
    fields: string[];
    busy: boolean;
  };
  oem: OemState;
  dvr: { loaded: boolean; state: string; busy: boolean };
}

const initial = (): RecState => ({
  opts: {},
  byFps: null,
  fpsActual: null,
  fpsRequested: null,
  codecNote: null,
  runtimeNote: null,
  layout: {
    loaded: false,
    layout: 'standard',
    useWindshield: false,
    windshieldAvailable: false,
    pending: false,
  },
  overlay: {
    s: null,
    busy: false,
    pos: { chipOpacity: 0, iconOpacity: 0, iconSizeDp: 20 },
  },
  tel: { enabled: false, catalog: null, fields: [], busy: false },
  oem: oemAtFirst(),
  dvr: { loaded: false, state: 'enabled', busy: false },
});

export const useSurvRec = create<RecState>()(() => initial());
const rGet = useSurvRec.getState;
const rSet = useSurvRec.setState;
type Section = 'layout' | 'overlay' | 'tel' | 'oem' | 'dvr';
function merge<K extends Section>(key: K, p: Partial<RecState[K]>) {
  rSet(s => ({ [key]: { ...s[key], ...p } } as Partial<RecState>));
}

const local = {
  layoutVersion: 0,
  overlayRead: 0,
  telVersion: 0,
  telInFlight: 0,
  oemLoad: 0,
  rectifyTimer: null as ReturnType<typeof setTimeout> | null,
  codecPending: false,
};

// ---- quality ----

function quality() {
  return apiTry<SurvQuality>('/api/settings/quality');
}

/** loadCameraFps: the parked quality and frame rate, their estimates and the codec notes. */
async function loadQuality() {
  const d = await quality();
  if (!d || !d.success) {
    if (!d) setConfig({ surveillanceCameraFps: 15 });
    return;
  }
  setConfig({
    surveillanceCameraFps: d.surveillanceCameraFps || d.cameraFps || 15,
    ...(d.surveillanceQuality || d.recordingQuality
      ? {
          surveillanceQuality: (d.surveillanceQuality ||
            d.recordingQuality) as string,
        }
      : {}),
  });
  rSet({
    opts: d.surveillanceQualityOptions || d.recordingQualityOptions || {},
    byFps: d.qualityOptionsByFps || null,
    fpsActual: d.cameraFpsActual ?? null,
    fpsRequested: d.cameraFpsRequested ?? null,
    ...codecNotes(d.codecAvailability, d.recordingCodecRuntime),
  });
}

/** After a save or reload: the estimates and codec notes only. */
async function refetchQualityOptions() {
  const d = await quality();
  if (!d || !d.success) return;
  const opts = d.surveillanceQualityOptions || d.recordingQualityOptions;
  rSet({
    ...codecNotes(d.codecAvailability, d.recordingCodecRuntime),
    ...(opts ? { opts, byFps: d.qualityOptionsByFps || null } : {}),
  });
}

/** Each tick: the notes and estimates always; the parked quality and frame rate when nothing is unsaved. */
async function reloadQuality() {
  if (local.codecPending) return;
  local.codecPending = true;
  try {
    const d = await quality();
    if (!d || !d.success) return;
    const opts = d.surveillanceQualityOptions || d.recordingQualityOptions;
    rSet({
      ...codecNotes(d.codecAvailability, d.recordingCodecRuntime),
      ...(opts ? { opts, byFps: d.qualityOptionsByFps || null } : {}),
      fpsActual: d.cameraFpsActual ?? null,
      fpsRequested: d.cameraFpsRequested ?? null,
    });
    if (hasUnsaved() || rt.inFlight > 0) return;
    const c = get().config;
    const p: Partial<Config> = {};
    const fps = d.surveillanceCameraFps || d.cameraFps;
    if (fps && fps !== c.surveillanceCameraFps) p.surveillanceCameraFps = fps;
    const tier = d.surveillanceQuality || d.recordingQuality;
    if (tier && tier !== c.surveillanceQuality) p.surveillanceQuality = tier;
    if (Object.keys(p).length === 0) return;
    setConfig(p);
    setSaved(p);
    markChanged();
  } finally {
    local.codecPending = false;
  }
}

// ---- unified (fisheye strength, clip length) ----

const clampRect = (v: unknown) =>
  typeof v === 'number' ? clamp(v, 0, 100) : 0;

/** From /api/settings/unified's recording section, at load and on every tick while nothing is unsaved. */
export function fromUnified(
  rec:
    | { rectifyStrength?: number; segmentDurationMinutes?: number }
    | undefined,
  reload: boolean,
) {
  if (!reload) {
    setConfig({
      rectifyStrength: clampRect(rec && rec.rectifyStrength),
      segmentDurationMinutes: clipMinutes(rec && rec.segmentDurationMinutes),
    });
    return;
  }
  if (!rec || hasUnsaved()) return;
  const p: Partial<Config> = {};
  if (typeof rec.rectifyStrength === 'number')
    p.rectifyStrength = clampRect(rec.rectifyStrength);
  if (typeof rec.segmentDurationMinutes === 'number')
    p.segmentDurationMinutes = clipMinutes(rec.segmentDurationMinutes);
  if (Object.keys(p).length === 0) return;
  setConfig(p);
  setSaved(p);
}

// ---- layout ----

type LayoutReply = {
  success?: boolean;
  layout?: Layout;
  dashcamUseWindshield?: boolean;
  windshieldAvailable?: boolean;
};

function layoutState(d: LayoutReply): Partial<RecState['layout']> {
  return {
    loaded: true,
    layout: d.layout === 'dashcam' ? 'dashcam' : 'standard',
    useWindshield: !!d.dashcamUseWindshield,
    windshieldAvailable: !!d.windshieldAvailable,
  };
}

async function loadLayout() {
  if (rGet().layout.pending) return;
  const v = local.layoutVersion;
  const d = await apiTry<LayoutReply>('/api/settings/surveillance-layout');
  if (d && d.success && !rGet().layout.pending && v === local.layoutVersion)
    merge('layout', layoutState(d));
}

export async function saveLayout(layout: Layout, useWindshield: boolean) {
  const prev = rGet().layout;
  if (!get().hydrated || prev.pending) return;
  local.layoutVersion++;
  merge('layout', { pending: true, layout, useWindshield });
  try {
    const d = await writeJson<LayoutReply>(
      '/api/settings/surveillance-layout',
      { layout, dashcamUseWindshield: useWindshield },
    );
    if (d) {
      merge('layout', layoutState(d));
      showToast(
        d.layout === 'dashcam'
          ? tr('recording.layout_dashcam_toast')
          : tr('recording.layout_standard_toast'),
        'success',
      );
    } else {
      merge('layout', {
        layout: prev.layout,
        useWindshield: prev.useWindshield,
      });
      showToast(tr('recording.layout_update_failed'), 'error');
    }
  } finally {
    merge('layout', { pending: false });
  }
}

// ---- status indicator ----

const OVERLAY_PATH = '/api/settings/status-overlay';

function sliderPos(s: OverlaySettings): Record<OverlaySlider, number> {
  return {
    chipOpacity: Math.floor((100 - s.chipOpacity) / 5) * 5,
    iconOpacity: Math.floor((100 - s.iconOpacity) / 5) * 5,
    iconSizeDp: 12 + Math.floor((s.iconSizeDp - 12) / 2) * 2,
  };
}

async function loadOverlay() {
  if (rGet().overlay.busy) return;
  const gen = ++local.overlayRead;
  const d = await apiTry<OverlaySettings & { success?: boolean }>(OVERLAY_PATH);
  if (!d || d.success !== true || rGet().overlay.busy) return;
  if (gen !== local.overlayRead) return;
  const s: OverlaySettings = {
    cameraVisible: !!d.cameraVisible,
    replayVisible: !!d.replayVisible,
    tripVisible: !!d.tripVisible,
    chipOpacity: d.chipOpacity,
    iconOpacity: d.iconOpacity,
    iconSizeDp: d.iconSizeDp,
  };
  merge('overlay', { s, pos: sliderPos(s) });
}

async function overlayWrite(body: Record<string, unknown>) {
  local.overlayRead++;
  merge('overlay', { busy: true });
  const d = await writeJson<Partial<OverlaySettings>>(OVERLAY_PATH, body);
  merge('overlay', { busy: false });
  return d;
}

// ---- telemetry overlay ----

const TEL_PATH = '/api/settings/telemetry-overlay';

async function loadTelemetry() {
  if (local.telInFlight > 0) return;
  const v = local.telVersion;
  const d = await apiTry<{
    success?: boolean;
    surveillanceEnabled?: boolean;
    fieldCatalog?: RecState['tel']['catalog'];
    fields?: Record<string, string[]>;
  }>(TEL_PATH);
  if (!d || !d.success || local.telInFlight > 0 || v !== local.telVersion)
    return;
  merge('tel', {
    enabled: !!d.surveillanceEnabled,
    catalog: d.fieldCatalog || null,
    ...(d.fields ? { fields: d.fields.surveillance || [] } : {}),
  });
}

async function telWrite(body: unknown) {
  local.telVersion++;
  local.telInFlight++;
  merge('tel', { busy: true });
  try {
    return await writeJson<{
      surveillanceEnabled?: boolean;
      fields?: Record<string, string[]>;
    }>(TEL_PATH, body);
  } finally {
    local.telInFlight--;
    if (local.telInFlight === 0) merge('tel', { busy: false });
  }
}

// ---- OEM dashcam ----

const dashcam = followOem('surveillance', {
  alive: () => rt.alive,
  load: () => loadOem(),
});

/** Only the newest load writes; an unsaved pick survives it. */
async function loadOem() {
  const token = ++local.oemLoad;
  merge('oem', { hydrating: true });
  try {
    const q = await recordingApi.quality();
    if (local.oemLoad !== token) return;
    const o = q && q.oemDashcam;
    const idUnset =
      !o ||
      typeof o.oemDashcamCameraId !== 'number' ||
      o.oemDashcamCameraId < 0;
    merge('oem', { idUnset });
    if (idUnset) return;
    const d = await apiTry<OemConfigReply & { surveillanceMode?: string }>(
      '/api/oem-dashcam/config',
    );
    if (local.oemLoad !== token) return;
    const server = oemMode(d?.surveillanceMode);
    const s = get();
    let mode = server;
    if (s.saved && s.config.oemSurveillanceMode !== s.saved.oemSurveillanceMode)
      mode = s.config.oemSurveillanceMode;
    else setConfig({ oemSurveillanceMode: server });
    setSaved({ oemSurveillanceMode: server });
    markChanged();
    merge('oem', dashcam.status(mode, d || {}));
  } catch {
    if (local.oemLoad === token && !rGet().oem.ever)
      merge('oem', {
        badge: { state: 'inactive', text: tr('oem_dashcam.status_idle') },
      });
  } finally {
    merge('oem', { hydrating: false });
  }
}

async function loadDvr() {
  const d = await recordingApi.nativeDvr();
  if (d && d.success)
    merge('dvr', { loaded: true, state: d.state || 'enabled' });
}

// ---- Apply ----

const QUALITY_KEYS = [
  'surveillanceQuality',
  'recordingCodec',
  'surveillanceCameraFps',
  'segmentDurationMinutes',
] as const;
const qualityLabels = (): Record<string, string> => ({
  surveillanceQuality: tr('surveillance.recording_quality'),
  recordingCodec: tr('recording.codec'),
  surveillanceCameraFps: tr('surveillance.camera_fps'),
  segmentDurationMinutes: tr('recording.clip_duration'),
});

/** Up to three writes, each committed on its own, so a failed half stays dirty. */
async function applyRecording() {
  const { config, saved } = get();
  // Only what changed: the dashcam page has some of these too, and could have changed them since.
  const pick = (keys: readonly (keyof Config)[]) =>
    Object.fromEntries(
      keys
        .filter(k => !saved || !same(config[k], saved[k]))
        .map(k => [k, config[k]]),
    ) as Partial<Config>;
  let firstError: unknown = null;
  const attempt = async (
    fields: Partial<Config>,
    save: () => Promise<void>,
  ) => {
    if (!Object.keys(fields).length) return;
    await save().catch(e => (firstError ??= e));
  };
  const quality = pick(QUALITY_KEYS);
  await attempt(quality, async () => {
    const q = await apiPost<{
      success?: boolean;
      error?: string;
      rejected?: { field: string }[];
    }>('/api/settings/quality', quality);
    if (!q || q.success === false)
      throw new Error((q && q.error) || tr('surveillance.request_rejected'));
    const rejected = (q.rejected || []).map(r => r.field);
    const taken = Object.fromEntries(
      Object.entries(quality).filter(([k]) => !rejected.includes(k)),
    ) as Partial<Config>;
    setSaved(taken);
    if (Object.keys(taken).length) refetchQualityOptions();
    if (rejected.length)
      throw new Error(rejected.map(f => qualityLabels()[f] || f).join(', '));
  });
  const around = pick(['preRecordSeconds', 'postRecordSeconds']);
  await attempt(around, async () => {
    await write('/api/surveillance/config', around);
    setSaved(around);
  });
  const fisheye = pick(['rectifyStrength']);
  await attempt(fisheye, async () => {
    await write('/api/settings/unified', {
      section: 'recording',
      data: { rectifyStrength: clampRect(fisheye.rectifyStrength) },
    });
    setSaved(fisheye);
  });
  if (firstError) throw firstError;
}

async function applyOem() {
  const mode = get().config.oemSurveillanceMode || 'off';
  let err: unknown = null;
  try {
    await write('/api/oem-dashcam/config', { surveillanceMode: mode });
    setSaved({ oemSurveillanceMode: mode });
  } catch (e) {
    err = e;
  }
  // Read back either way so the pick shows what the car took.
  if (!err && mode !== 'off') dashcam.settle();
  else await loadOem();
  if (err) throw err;
}

registerApply('recording', applyRecording);
registerApply('oem', applyOem);

// ---- actions ----

function change(p: Partial<Config>) {
  setConfig(p);
  markChanged();
}

export const survRec = {
  setPre: (n: number) => change({ preRecordSeconds: n }),
  setPost: (n: number) => change({ postRecordSeconds: n }),
  setQuality(
    q:
      | { tier: string }
      | { codec: string }
      | { fps: number }
      | { clip: number },
  ) {
    if ('tier' in q) change({ surveillanceQuality: q.tier });
    else if ('codec' in q) change({ recordingCodec: q.codec });
    else if ('fps' in q) change({ surveillanceCameraFps: q.fps });
    else change({ segmentDurationMinutes: clipMinutes(q.clip) });
  },

  /** Saves on its own 200 ms after the last move, and Apply sends it too. */
  setRectify(v: number) {
    const value = clampRect(Math.round(v));
    change({ rectifyStrength: value });
    if (local.rectifyTimer) clearTimeout(local.rectifyTimer);
    local.rectifyTimer = setTimeout(() => {
      write('/api/settings/unified', {
        section: 'recording',
        data: { rectifyStrength: value },
      })
        .then(() => {
          setSaved({ rectifyStrength: value });
          markChanged();
        })
        .catch(() => {});
    }, 200);
  },

  async toggleOverlay(key: OverlayKey, on: boolean) {
    const o = rGet().overlay;
    if (!get().hydrated || o.busy || !o.s) return;
    merge('overlay', { s: { ...o.s, [key]: on } });
    const d = await overlayWrite({ [key]: on });
    if (d) {
      const cur = rGet().overlay.s;
      if (cur) merge('overlay', { s: { ...cur, [key]: !!d[key] } });
      showToast(tr('surveillance.status_overlay_saved'), 'success');
    } else {
      await loadOverlay();
      showToast(tr('surveillance.status_overlay_save_failed'), 'error');
    }
  },
  previewSlider(key: OverlaySlider, v: number) {
    merge('overlay', { pos: { ...rGet().overlay.pos, [key]: v } });
  },
  async saveSlider(key: OverlaySlider, v: number) {
    const o = rGet().overlay;
    if (!get().hydrated || o.busy || !o.s) return;
    const desired = key === 'iconSizeDp' ? v : 100 - v;
    const d = await overlayWrite({ [key]: desired });
    if (d && typeof d[key] === 'number') {
      const cur = rGet().overlay.s;
      if (cur) merge('overlay', { s: { ...cur, [key]: d[key] as number } });
      showToast(tr('surveillance.status_overlay_saved'), 'success');
    } else if (d) {
      showToast(tr('surveillance.status_overlay_saved'), 'success');
    } else {
      await loadOverlay();
      showToast(tr('surveillance.status_overlay_save_failed'), 'error');
    }
  },

  async toggleTelemetry(on: boolean) {
    if (!get().hydrated || rGet().tel.busy) return;
    merge('tel', { enabled: on });
    const d = await telWrite({ surveillanceEnabled: on });
    if (d) {
      merge('tel', { enabled: !!d.surveillanceEnabled });
      showToast(
        d.surveillanceEnabled
          ? tr('recording.telemetry_overlay_enabled')
          : tr('recording.telemetry_overlay_disabled'),
        'success',
      );
    } else {
      merge('tel', { enabled: !on });
      showToast(tr('recording.overlay_update_failed'), 'error');
    }
  },
  async toggleField(key: string, on: boolean) {
    if (!get().hydrated || local.telInFlight > 0) return;
    const cur = rGet().tel.fields;
    const fields = on ? [...cur, key] : cur.filter(k => k !== key);
    merge('tel', { fields });
    const d = await telWrite({ fields: { surveillance: fields } });
    if (!d) await loadTelemetry();
    else if (d.fields) merge('tel', { fields: d.fields.surveillance || [] });
  },

  setOemMode(mode: OemMode) {
    change({ oemSurveillanceMode: mode });
  },

  async toggleDvr() {
    const dvr = rGet().dvr;
    if (dvr.busy) return;
    merge('dvr', { busy: true });
    const state = await switchNativeDvr(dvr.state === 'disabled');
    merge('dvr', { busy: false, ...(state && { state }) });
  },
};

// ---- lifecycle ----

/** Before the saved baseline is taken: the quality reply fills Apply fields. */
export async function startRecordingTabs() {
  rSet(initial());
  await Promise.all([
    loadQuality(),
    loadLayout(),
    loadOverlay(),
    loadTelemetry(),
    loadOem(),
    loadDvr(),
  ]);
}

/** Every 10 s with the config reload. */
export function tickRecordingTabs() {
  reloadQuality();
  loadTelemetry();
  loadOem();
  loadDvr();
  loadLayout();
  loadOverlay();
}

export { refetchQualityOptions };
