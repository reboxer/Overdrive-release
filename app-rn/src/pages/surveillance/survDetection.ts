// Shared: the Detection tab's actions: the Apply fields (preset, sensitivity, zone, side-camera boost,
// cameras, object classes), Safe Locations (safe-locations.js) and the per-camera detection-zone grid
// (roi-schedule.js RoiEditor), each of the last two with its own store and its own saves.
import { create } from 'zustand';
import { apiDelete, apiGet, apiPost, apiPut } from '@api/client';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import {
  enqueue,
  get,
  markChanged,
  rt,
  setConfig,
  type Config,
  type DetectionZone,
} from './survCore';

// ---- Apply fields ----

const PRESETS: Record<
  string,
  {
    sensitivityLevel: number;
    detectionZone: DetectionZone;
    loiteringTime: number;
    shadowFilter: number;
  }
> = {
  outdoor: {
    sensitivityLevel: 3,
    detectionZone: 'normal',
    loiteringTime: 3,
    shadowFilter: 2,
  },
  garage: {
    sensitivityLevel: 4,
    detectionZone: 'close',
    loiteringTime: 2,
    shadowFilter: 1,
  },
  street: {
    sensitivityLevel: 3,
    detectionZone: 'normal',
    loiteringTime: 5,
    shadowFilter: 3,
  },
};

/** The preset whose sensitivity, zone and loitering time match, or null (Custom). */
export function presetMatch(c: Config, name?: string): string | null {
  const names = name ? [name] : Object.keys(PRESETS);
  for (const n of names) {
    const p = PRESETS[n];
    if (
      p &&
      Number(c.sensitivityLevel) === p.sensitivityLevel &&
      c.detectionZone === p.detectionZone &&
      Number(c.loiteringTime) === p.loiteringTime
    )
      return n;
  }
  return null;
}

/** Side-camera boost reads Q1 (right) and Q3 (left). */
export function sideBoost(c: Config) {
  const ov = c.quadrantOverrides || {};
  const q1 = ov.Q1 || {};
  const q3 = ov.Q3 || {};
  return {
    on: !!(
      q1.sensitivityLevel ||
      q3.sensitivityLevel ||
      q1.detectionZone ||
      q3.detectionZone
    ),
    sens: q1.sensitivityLevel || q3.sensitivityLevel || 4,
    zone: (q1.detectionZone || q3.detectionZone || 'extended') as DetectionZone,
  };
}

function change(p: Partial<Config>) {
  setConfig(p);
  markChanged();
}

/** After a manual edit: the preset that now matches is selected again (_deselectPresetIfCustom). */
function changeTuning(p: Partial<Config>) {
  setConfig(p);
  const match = presetMatch(get().config);
  if (match) setConfig({ environmentPreset: match });
  markChanged();
}

function writeSide(sens: number | null, zone: DetectionZone | null) {
  const ov = { ...(get().config.quadrantOverrides || {}) };
  if (sens == null && zone == null) {
    delete ov.Q1;
    delete ov.Q3;
  } else {
    const perQ: { sensitivityLevel?: number; detectionZone?: DetectionZone } =
      {};
    if (sens != null) perQ.sensitivityLevel = sens;
    if (zone != null) perQ.detectionZone = zone;
    ov.Q1 = perQ;
    ov.Q3 = { ...perQ };
  }
  change({ quadrantOverrides: ov });
}

export type DetectionFlag =
  | 'motionSalienceEnabled'
  | 'discardEmptyBrightMotionEvents'
  | 'discardEmptyMotionAtNight'
  | 'cameraFront'
  | 'cameraRight'
  | 'cameraLeft'
  | 'cameraRear'
  | 'detectPerson'
  | 'detectCar'
  | 'detectBike'
  | 'detectAnimal'
  | 'motionHeatmap'
  | 'filterDebugLog';

export const detection = {
  setPreset(name: string) {
    const p = PRESETS[name];
    if (!p) return;
    change({ environmentPreset: name, ...p });
  },
  setSensitivity: (n: number) => changeTuning({ sensitivityLevel: n }),
  setZone: (z: DetectionZone) => changeTuning({ detectionZone: z }),
  setLoitering: (n: number) => changeTuning({ loiteringTime: n }),
  setApproach: (n: number) => change({ approachTrigger: n }),
  setDwell: (n: number) => change({ criticalDwell: n }),
  setShadow: (n: number) => change({ shadowFilter: n }),
  setFlag: (key: DetectionFlag, on: boolean) =>
    change({ [key]: on } as Partial<Config>),
  setSideBoost(on: boolean) {
    const b = sideBoost(get().config);
    if (on) writeSide(b.sens, b.zone);
    else writeSide(null, null);
  },
  setSideSens: (n: number) => writeSide(n, sideBoost(get().config).zone),
  setSideZone: (z: DetectionZone) => writeSide(sideBoost(get().config).sens, z),
};

// ---- Safe Locations ----

/** The radius slider: 5 m steps up to 500 m over most of it, then 100 m steps up to 5 km. */
export const RADIUS_STEPS = 142;
const SMALL_STEPS = 97;
export const radiusAt = (step: number) =>
  step <= SMALL_STEPS ? 15 + step * 5 : 500 + (step - SMALL_STEPS) * 100;
export const radiusStep = (metres: number) =>
  metres <= 500
    ? Math.max(0, Math.round((metres - 15) / 5))
    : Math.min(RADIUS_STEPS, SMALL_STEPS + Math.round((metres - 500) / 100));

export interface SafeZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
  enabled: boolean;
}

interface SafeReply {
  success?: boolean;
  error?: string;
  featureEnabled?: boolean;
  enabled?: boolean;
  zone?: SafeZone;
  zones?: SafeZone[];
  hasGps?: boolean;
  lat?: number;
  lng?: number;
  accuracy?: number;
  gpsFixAgeMs?: number | null;
  inSafeZone?: boolean;
  currentZone?: string;
  nearestDistanceM?: number;
}

type SafeKind = 'safe' | 'outside' | 'pending';

interface SafeState {
  ready: boolean;
  enabled: boolean;
  pending: boolean;
  zones: SafeZone[];
  zonePending: Record<string, boolean>;
  statusText: string;
  statusKind: SafeKind;
  gpsText: string;
  gps: { lat: number; lng: number } | null;
  /** The place the car is in, whether or not it is switched on. */
  here: string | null;
  /** The radius a new zone starts with (the page's map circle). */
  radius: number;
}

const safeInitial = (): SafeState => ({
  ready: false,
  enabled: false,
  pending: false,
  zones: [],
  zonePending: {},
  statusText: tr('safe_loc.waiting_gps'),
  statusKind: 'pending',
  gpsText: '--',
  gps: null,
  here: null,
  radius: 150,
});

export const useSafe = create<SafeState>()(() => safeInitial());
const sGet = useSafe.getState;
const sSet = useSafe.setState;

async function safeRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<SafeReply> {
  const run =
    method === 'GET'
      ? apiGet<SafeReply>(path)
      : method === 'POST'
      ? apiPost<SafeReply>(path, body)
      : method === 'PUT'
      ? apiPut<SafeReply>(path, body)
      : apiDelete<SafeReply>(path, body);
  const data = await run;
  if (!data || data.success === false)
    throw new Error((data && data.error) || tr('errors.generic'));
  return data;
}

function ageSuffix(ageMs: unknown): string {
  if (ageMs === undefined) return '';
  if (typeof ageMs !== 'number') return ` · ${tr('status.stale')}`;
  const minutes = Math.floor(ageMs / 60000);
  if (minutes < 1) return '';
  if (minutes < 60)
    return ` · ${tr('dashboard.time_minutes_ago', { n: minutes })}`;
  return ` · ${tr('dashboard.time_hours_ago', {
    n: Math.floor(minutes / 60),
  })}`;
}

function safeStatus(d: SafeReply, zones: SafeZone[]): Partial<SafeState> {
  const hasGps =
    !!d.hasGps && typeof d.lat === 'number' && typeof d.lng === 'number';
  let statusText: string;
  let statusKind: SafeKind = 'pending';
  if (d.inSafeZone) {
    statusText = tr('safe_loc.in_safe_zone', {
      zone: d.currentZone || '',
      meters: d.nearestDistanceM ?? 0,
    });
    statusKind = 'safe';
  } else if (hasGps && zones.length > 0) {
    statusText = tr('safe_loc.outside_zone', {
      meters: d.nearestDistanceM ?? 0,
    });
    statusKind = 'outside';
  } else {
    statusText =
      zones.length === 0
        ? tr('safe_loc.no_zones_yet')
        : tr('safe_loc.waiting_gps');
  }
  return {
    here: d.currentZone || null,
    statusText,
    statusKind,
    gps: hasGps ? { lat: d.lat as number, lng: d.lng as number } : null,
    gpsText: hasGps
      ? `${(d.lat as number).toFixed(6)}, ${(d.lng as number).toFixed(
          6,
        )} (±${Math.round(d.accuracy || 0)}m)${ageSuffix(d.gpsFixAgeMs)}`
      : '--',
  };
}

const SAFE_PATH = '/api/surveillance/safe-locations';

async function loadSafe(): Promise<boolean> {
  try {
    const d = await safeRequest('GET', SAFE_PATH);
    const zones = d.zones || [];
    sSet({
      ready: true,
      enabled: d.featureEnabled === true,
      zones,
      ...safeStatus(d, zones),
    });
    return true;
  } catch {
    return false;
  }
}

/** Every 5 s: the status and GPS lines (the zone list changes only through this page). */
export async function refreshSafe() {
  if (!sGet().ready) {
    await loadSafe();
    return;
  }
  try {
    const d = await apiGet<SafeReply>(SAFE_PATH);
    if (!d) return;
    const s = sGet();
    // The switch and the zone list too, unless one of them is being saved here.
    const idle =
      !s.pending &&
      Object.keys(s.zonePending).length === 0 &&
      rt.inFlight === 0;
    const zones = idle && d.zones ? d.zones : s.zones;
    sSet({
      ...safeStatus(d, zones),
      ...(idle
        ? {
            zones,
            ...(typeof d.featureEnabled === 'boolean'
              ? { enabled: d.featureEnabled }
              : {}),
          }
        : {}),
    });
  } catch {
    // silent, like the page
  }
}

export const safe = {
  async toggleFeature(on: boolean) {
    const s = sGet();
    if (!s.ready || s.pending) return;
    const previous = s.enabled;
    sSet({ pending: true, enabled: on });
    try {
      const d = await enqueue(() =>
        safeRequest('POST', `${SAFE_PATH}/toggle`, { enabled: on }),
      );
      const now = typeof d.enabled === 'boolean' ? d.enabled : on;
      sSet({ enabled: now });
      showToast(
        now ? tr('safe_loc.enabled') : tr('safe_loc.disabled'),
        'success',
      );
    } catch {
      sSet({ enabled: previous });
      showToast(tr('safe_loc.toggle_failed'), 'error');
    } finally {
      sSet({ pending: false });
    }
  },

  setRadius: (r: number) => sSet({ radius: r }),

  async addZone(name: string, radiusM: number) {
    const gps = sGet().gps;
    if (!gps) {
      showToast(tr('safe_loc.no_gps'), 'error');
      return;
    }
    try {
      const d = await enqueue(() =>
        safeRequest('POST', SAFE_PATH, {
          name,
          lat: gps.lat,
          lng: gps.lng,
          radiusM,
        }),
      );
      const zone = d.zone;
      if (!zone) throw new Error(tr('safe_loc.add_zone_failed'));
      sSet(s => ({ zones: [...s.zones, zone], radius: radiusM }));
      refreshSafe();
      showToast(
        tr('safe_loc.zone_added', { name: zone.name, radius: zone.radiusM }),
        'success',
      );
    } catch (e) {
      showToast(
        (e instanceof Error && e.message) || tr('safe_loc.add_zone_failed'),
        'error',
      );
    }
  },

  async editZone(id: string, name: string, radiusM: number) {
    try {
      await enqueue(() => safeRequest('PUT', SAFE_PATH, { id, name, radiusM }));
      sSet(s => ({
        zones: s.zones.map(z => (z.id === id ? { ...z, name, radiusM } : z)),
      }));
      showToast(tr('safe_loc.zone_updated', { name }), 'success');
    } catch (e) {
      showToast(
        (e instanceof Error && e.message) || tr('safe_loc.update_zone_failed'),
        'error',
      );
    }
  },

  async toggleZone(id: string, on: boolean) {
    const zone = sGet().zones.find(z => z.id === id);
    if (!zone || sGet().zonePending[id]) return;
    const previous = zone.enabled;
    const put = (enabled: boolean) =>
      sSet(s => ({
        zones: s.zones.map(z => (z.id === id ? { ...z, enabled } : z)),
      }));
    sSet(s => ({ zonePending: { ...s.zonePending, [id]: true } }));
    put(on);
    try {
      await enqueue(() => safeRequest('PUT', SAFE_PATH, { id, enabled: on }));
    } catch (e) {
      put(previous);
      showToast(
        (e instanceof Error && e.message) || tr('safe_loc.toggle_failed'),
        'error',
      );
    } finally {
      sSet(s => {
        const zonePending = { ...s.zonePending };
        delete zonePending[id];
        return { zonePending };
      });
    }
  },

  async deleteZone(id: string) {
    const zone = sGet().zones.find(z => z.id === id);
    if (!zone) return;
    const ok = await confirmDialog({
      title: tr('safe_loc.delete_title'),
      body: tr('safe_loc.delete_body', { name: zone.name }),
      confirmLabel: tr('common.delete'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    try {
      // The id goes in the query too: some WebViews drop DELETE bodies.
      await enqueue(() =>
        safeRequest('DELETE', `${SAFE_PATH}?id=${encodeURIComponent(id)}`, {
          id,
        }),
      );
      sSet(s => ({ zones: s.zones.filter(z => z.id !== id) }));
      showToast(tr('safe_loc.zone_deleted'), 'success');
    } catch (e) {
      showToast(
        (e instanceof Error && e.message) || tr('errors.delete_failed'),
        'error',
      );
    }
  },
};

// ---- Detection zones (10 x 8 blocks of 32 px over a 320 x 240 camera frame) ----

export const GRID_COLS = 10;
export const GRID_ROWS = 8;
const TOTAL = GRID_COLS * GRID_ROWS;
const LEGACY_ROWS = 7;
const LEGACY_TOTAL = 70;
const QK = ['Q0', 'Q1', 'Q2', 'Q3'];
/** Grid tabs in the page's order: 0 front, 1 right, 2 rear, 3 left. */
export const camNames = () => [
  tr('roi.cam_front'),
  tr('roi.cam_right'),
  tr('roi.cam_rear'),
  tr('roi.cam_left'),
];

interface RoiState {
  loaded: boolean;
  q: number;
  enabled: boolean[];
  blocks: number[][];
  savedEnabled: boolean[];
  savedBlocks: number[][];
  saving: boolean;
  /** Bumped to read a fresh snapshot. */
  snapRev: number;
}

const full = () => Array.from({ length: TOTAL }, () => 1);
const roiInitial = (): RoiState => ({
  loaded: false,
  q: 0,
  enabled: [false, false, false, false],
  blocks: [full(), full(), full(), full()],
  savedEnabled: [false, false, false, false],
  savedBlocks: [full(), full(), full(), full()],
  saving: false,
  snapRev: Date.now(),
});

export const useRoi = create<RoiState>()(() => roiInitial());
const rGet = useRoi.getState;
const rSet = useRoi.setState;
let roiSeq = 0;
let roiOk = 0;

async function loadRoi(onlyIfClean = false) {
  const seq = ++roiSeq;
  try {
    const d = await apiGet<{ success?: boolean; config?: Config }>(
      '/api/surveillance/config',
    );
    if (!d || d.success === false || seq < roiOk) return;
    // A tick's read must not wipe paint made while it was out.
    if (onlyIfClean && (roiDirty() || rGet().saving)) return;
    roiOk = seq;
    const cfg = (d.config || d) as Record<string, unknown>;
    const s = rGet();
    const enabled = [...s.enabled];
    const blocks = s.blocks.map(b => [...b]);
    for (let q = 0; q < 4; q++) {
      const en = cfg[`roiEnabled_${QK[q]}`];
      if (en !== undefined) enabled[q] = !!en;
      const ba = cfg[`roiBlocks_${QK[q]}`];
      if (
        Array.isArray(ba) &&
        (ba.length === TOTAL || ba.length === LEGACY_TOTAL)
      ) {
        const b = ba.map(v => (v ? 1 : 0));
        // An old 7-row mask repeats its last row for the eighth.
        if (ba.length === LEGACY_TOTAL)
          for (let col = 0; col < GRID_COLS; col++)
            b[LEGACY_TOTAL + col] = b[(LEGACY_ROWS - 1) * GRID_COLS + col];
        blocks[q] = b;
      }
    }
    rSet({
      loaded: true,
      enabled,
      blocks,
      savedEnabled: [...enabled],
      savedBlocks: blocks.map(b => [...b]),
    });
  } catch {
    // stays not loaded; edits are blocked
  }
}

function roiBlocked() {
  if (rGet().loaded) return false;
  showToast(tr('roi.zones_not_loaded'), 'error');
  return true;
}

export function roiDirty(s: RoiState = rGet()) {
  const q = s.q;
  if (s.enabled[q] !== s.savedEnabled[q]) return true;
  return s.blocks[q].some((v, i) => v !== s.savedBlocks[q][i]);
}

function setBlocks(q: number, b: number[]) {
  rSet(s => {
    const blocks = [...s.blocks];
    blocks[q] = b;
    return { blocks };
  });
}

export const roi = {
  select: (q: number) => rSet({ q, snapRev: Date.now() }),

  toggle(on: boolean) {
    if (roiBlocked()) return;
    rSet(s => {
      const enabled = [...s.enabled];
      enabled[s.q] = on;
      return { enabled };
    });
    // The switch saves at once: with the grid hidden, Save is out of reach.
    roi.save();
  },

  /** Paints one block; returns false when the edit is blocked. */
  paint(idx: number, value: number): boolean {
    const s = rGet();
    if (!s.enabled[s.q] || !s.loaded) return false;
    if (s.blocks[s.q][idx] === value) return true;
    const b = [...s.blocks[s.q]];
    b[idx] = value;
    setBlocks(s.q, b);
    return true;
  },
  canPaint: () => {
    const s = rGet();
    return s.enabled[s.q] && !roiBlocked();
  },

  all() {
    if (roiBlocked()) return;
    setBlocks(rGet().q, full());
  },
  none() {
    if (roiBlocked()) return;
    setBlocks(
      rGet().q,
      Array.from({ length: TOTAL }, () => 0),
    );
  },

  async save() {
    if (roiBlocked()) return;
    const s = rGet();
    const q = s.q;
    const en = s.enabled[q];
    const sent = [...s.blocks[q]];
    const payload: Record<string, unknown> = { roiGridVersion: 2 };
    payload[`roiEnabled_${QK[q]}`] = en;
    // Blocks go only when enabling: the server derives the flag from them.
    if (en) payload[`roiBlocks_${QK[q]}`] = sent;
    rSet({ saving: true });
    try {
      await enqueue(() => apiPost('/api/surveillance/config', payload));
      rSet(cur => {
        const savedBlocks = [...cur.savedBlocks];
        const savedEnabled = [...cur.savedEnabled];
        savedBlocks[q] = sent;
        savedEnabled[q] = en;
        return { savedBlocks, savedEnabled };
      });
      showToast(
        tr(en ? 'roi.zone_saved' : 'roi.roi_disabled', { cam: camNames()[q] }),
        'success',
      );
      loadRoi();
    } catch {
      showToast(tr('roi.save_failed'), 'error');
    } finally {
      rSet({ saving: false });
    }
  },
};

// ---- lifecycle ----

/** Every 10 s: the zone grid, unless it has unsaved paint or a save on its way. */
export function tickDetection() {
  const s = rGet();
  if (s.saving || roiDirty(s) || rt.inFlight > 0) return;
  loadRoi(true);
}

/** Resets and loads both. */
export function startDetection(): void {
  useSafe.setState(safeInitial());
  useRoi.setState(roiInitial());
  loadSafe();
  loadRoi();
}
