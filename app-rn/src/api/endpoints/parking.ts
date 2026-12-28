// Shared: /api/parking calls (state, settings, sessions) and the parking side of place lookup.
import { apiDelete, apiGet, apiPost } from '@api/client';

export interface ParkingConfig {
  enabled?: boolean;
  snapshots?: boolean;
  neighbours?: boolean;
  signage?: boolean;
  retentionDays?: number;
  storageCapMb?: number;
  endTrigger?: 'return' | 'power_on' | 'drive_away';
}

interface Signage {
  found?: boolean;
  level?: string;
  zone?: string;
  bay?: string;
  label?: string;
  confidence?: number;
  evidence?: { text: string }[];
}

export interface ParkingSession {
  sessionId: string;
  startedMs: number;
  /** Missing while the car is still parked. */
  endedMs?: number;
  open?: boolean;
  endTrigger?: string;
  gps?: {
    lat?: number;
    lng?: number;
    accuracy?: number;
    quality?: 'FRESH' | 'RECENT' | 'STALE' | 'UNKNOWN';
  };
  place?: { short?: string; displayName?: string };
  /** The safe zone's name, when parked in one. */
  safeZone?: string;
  sentryState?: string;
  snapshots?: {
    arrivedOk?: boolean;
    arrivedMs?: number;
    returnedOk?: boolean;
    returnedMs?: number;
  };
  signageState?: 'pending' | 'done' | 'skipped' | 'unavailable';
  signage?: Signage;
  eventCount?: number;
  neighbourCount?: number;
  energy?: {
    /** Signed net change. */
    kwh?: number;
    socDelta?: number;
    /** 'soc' marks an estimate. */
    source?: 'bms' | 'soc';
    /** Above the source's noise; a flat reading is not shown. */
    measurable?: boolean;
    charged?: boolean;
  };
}

export interface ParkingStatus {
  success?: boolean;
  enabled?: boolean;
  running?: boolean;
  config?: ParkingConfig;
  signageModels?: boolean;
  current?: ParkingSession | null;
  latest?: ParkingSession | null;
}

export interface Neighbour {
  id: number | string;
  /** 0 front, 1 right, 2 rear, 3 left. */
  side: number;
  kind?: string;
  classGroup?: string;
  status?: string;
  confirmed?: boolean;
  firstSeenMs?: number;
  arrivedMs?: number;
  departedMs?: number;
  lastSeenMs?: number;
  /** Clip file names. */
  arrivalEvent?: string;
  departureEvent?: string;
  frames?: { name: string; side?: string }[];
}

export interface ParkingEvent {
  filename?: string;
  timestamp: number;
  heroThumbnailUrl?: string;
  thumbnailUrl?: string;
  peakSeverity?: string;
  personCount?: number;
  vehicleCount?: number;
  bikeCount?: number;
  animalCount?: number;
  cameras?: string[] | string;
}

export type Side = 'front' | 'right' | 'rear' | 'left';
export const SIDES: Side[] = ['front', 'right', 'rear', 'left'];

export type Stills = Partial<Record<Side | 'mosaic', string>>;

export interface ParkingDetail {
  session: ParkingSession;
  neighbours?: Neighbour[];
  events?: ParkingEvent[];
  assets?: { arrived?: Stills; returned?: Stills };
}

export interface ParkingGeocoding {
  enabled: boolean;
  allowOnline: boolean;
  /** Following the sentry or dashcam choice until parking has its own. */
  inherited: boolean;
}

export const PARKING_PAGE_SIZE = 24;

const one = (id: string) => `/api/parking/sessions/${encodeURIComponent(id)}`;

export const parkingAsset = (id: string, file: string) =>
  `/parking/asset/${encodeURIComponent(id)}/${encodeURIComponent(file)}`;

export async function getParkingStatus(
  signal?: AbortSignal,
): Promise<ParkingStatus> {
  const r = await apiGet<ParkingStatus>('/api/parking/status', signal);
  if (!r || r.success === false) throw new Error('parking status unavailable');
  return r;
}

/** The saved settings, or null when the car refused. */
export async function saveParkingConfig(
  change: ParkingConfig,
): Promise<ParkingConfig | null> {
  const r = await apiPost<{ success?: boolean; config?: ParkingConfig }>(
    '/api/parking/config',
    change,
  );
  return (r?.success && r.config) || null;
}

/** `total` counts every stored session, whatever the range. */
export async function getParkingSessions(
  range: { from?: number; to?: number; limit: number; offset?: number },
  signal?: AbortSignal,
): Promise<{ sessions: ParkingSession[]; total: number }> {
  const { from = 0, to = 0, limit, offset = 0 } = range;
  let url = `/api/parking/sessions?limit=${limit}&offset=${offset}`;
  if (from > 0) url += `&from=${Math.round(from)}`;
  if (to > 0) url += `&to=${Math.round(to)}`;
  const r = await apiGet<{
    success?: boolean;
    sessions?: ParkingSession[];
    total?: number;
  }>(url, signal);
  if (!r || r.success === false || !Array.isArray(r.sessions))
    throw new Error('parking list unavailable');
  return { sessions: r.sessions, total: r.total ?? 0 };
}

export async function getParkingSession(
  id: string,
  signal?: AbortSignal,
): Promise<ParkingDetail> {
  const r = await apiGet<ParkingDetail>(one(id), signal);
  if (!r?.session) throw new Error('parking session unavailable');
  return r;
}

export async function deleteParkingSession(id: string): Promise<boolean> {
  return !!(await apiDelete<{ success?: boolean }>(one(id)))?.success;
}

/** Queues another read of the garage signs. */
export async function readSignageAgain(id: string): Promise<boolean> {
  return !!(await apiPost<{ success?: boolean }>(`${one(id)}/signage`, {}))
    ?.success;
}

const geocoding = (p?: Partial<ParkingGeocoding>): ParkingGeocoding | null =>
  p
    ? {
        enabled: !!p.enabled,
        allowOnline: !!p.allowOnline,
        inherited: !!p.inherited,
      }
    : null;

export async function getParkingGeocoding(): Promise<ParkingGeocoding | null> {
  const r = await apiGet<{ parking?: Partial<ParkingGeocoding> }>(
    '/api/settings/geocoding',
  );
  return geocoding(r?.parking);
}

export async function saveParkingGeocoding(change: {
  enabled: boolean;
  allowOnline: boolean;
}): Promise<ParkingGeocoding | null> {
  const r = await apiPost<{
    success?: boolean;
    parking?: Partial<ParkingGeocoding>;
  }>('/api/settings/geocoding', { parking: change });
  return r?.success ? geocoding(r.parking) : null;
}
