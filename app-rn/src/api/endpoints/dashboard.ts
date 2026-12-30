// Shared: the car API reads behind the Dashboard (the classic DashboardFragment's sources).
import { apiGet, apiPost } from '@api/client';

/** GET /status: the cockpit state the hero shows (DashboardStatusParser's fields). */
export interface VehicleStatus {
  status?: string;
  vehicleDataReady?: boolean;
  soc?: { percent?: number | null };
  soh?: { percent?: number | null };
  range?: {
    totalRangeKm?: number | null;
    elecRangeKm?: number | null;
    fuelRangeKm?: number | null;
    fuelPercent?: number | null;
    isPhev?: boolean;
    isLow?: boolean;
    isCritical?: boolean;
    personalized?: { evKm?: number | null; fuelKm?: number | null };
  };
  /** The 12 V battery. */
  battery?: VoltBattery;
  distanceUnit?: string;
  pressureUnit?: 'kpa' | 'psi' | 'bar';
  personalizedRangeFirst?: boolean;
  charging?: ChargingStatus;
  /** One entry per camera recording now. */
  recording?: unknown[];
}

export interface VoltBattery {
  available?: boolean;
  isStale?: boolean;
  voltage?: number | null;
}

export interface ChargingStatus {
  charging?: boolean;
  plugged?: boolean;
  full?: boolean;
  fault?: boolean;
  isError?: boolean;
  status?: string | null;
  powerKw?: number | null;
  chargingPowerKW?: number | null;
  isEstimated?: boolean;
  powerSource?: string;
  timeToFullMin?: number | null;
  sessionKwh?: number | null;
  sessionEnergySource?: string | null;
  sessionEnergyEstimated?: boolean;
  sessionEnergyIncomplete?: boolean;
}

/** GET /api/trips/range: the learned range per leg. */
export interface LearnedRangeReply {
  success?: boolean;
  range?: { predictedRangeKm?: number | null };
  fuelRange?: { predictedRangeKm?: number | null };
}

/** GET /api/daemons. */
export interface DaemonsReply {
  daemons?: {
    id: string;
    group?: 'core' | 'optional';
    running?: boolean | null;
    starting?: boolean;
  }[];
  tunnels?: { type: string; running?: boolean; state?: string; url?: string }[];
  urlsHidden?: boolean;
}

/** GET /api/recordings/stats. */
export interface RecordingStats {
  success?: boolean;
  warming?: boolean;
  indexUnavailable?: boolean;
  totalCount?: number;
  totalSize?: number;
  totalTodayCount?: number;
  sentryTodayCount?: number;
  proximityTodayCount?: number;
  byType?: Record<string, { todayCount?: number }>;
}

/** GET /api/settings/storage: free and total per volume, and which one recordings use. */
export interface StorageSettings {
  success?: boolean;
  recordingsStorageTypeActive?: string;
  surveillanceStorageTypeActive?: string;
  recordingsSize?: number;
  surveillanceSize?: number;
  internalFreeSpace?: number;
  internalTotalSpace?: number;
  sdCardFreeSpace?: number;
  sdCardTotalSpace?: number;
  usbFreeSpace?: number;
  usbTotalSpace?: number;
}

export interface SelectedModel {
  selectedModelId?: string | null;
  modelId?: string;
  modelSource?: string;
  /** The owner's paint and interior colours (hex), when set. */
  color?: string;
  interior?: string;
}

/** GET /api/performance/soh: what the vehicle dialog's summary shows. */
export interface SohStatus {
  nominalCapacityKwh?: number;
  nominalSource?: string;
  displaySoh?: number;
  displaySource?: string;
  estimatedCapacityKwh?: number;
  modelId?: string | null;
  calibration?: { soh?: number; timestampMs?: number } | null;
}

interface ModelManifest {
  models?: {
    id?: string;
    name?: string;
    title?: string;
    nominalKwh?: number;
    /** Every battery size it is sold with. */
    packKwh?: number[];
  }[];
}

export interface ParkingDelta {
  available?: boolean;
  deltaSoc?: number;
  deltaKwh?: number;
  onTs?: number;
}

export interface LastCharge {
  available?: boolean;
  energyAddedKwh?: number;
  durationMinutes?: number;
  energyEstimated?: boolean;
  energyIncomplete?: boolean;
}

export interface AiInsightReply {
  enabled?: boolean;
  item?: {
    id?: string | number;
    title?: string;
    text?: string;
    createdAt?: number;
    model?: string;
  } | null;
}

/** A read the Dashboard can live without: null when it fails. */
async function soft<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  try {
    return await apiGet<T>(path, signal);
  } catch {
    return null;
  }
}

/** Sold with several battery sizes: the car knows which one it has. */
export const hasPackChoice = (m: { nominalKwh?: number; packKwh?: number[] }) =>
  !!m.packKwh?.some(k => k > 0 && k !== m.nominalKwh);

export const dashboardApi = {
  status: (s?: AbortSignal) => soft<VehicleStatus>('/status', s),
  learnedRange: (s?: AbortSignal) =>
    soft<LearnedRangeReply>('/api/trips/range', s),
  daemons: (s?: AbortSignal) => soft<DaemonsReply>('/api/daemons', s),
  recordingStats: (s?: AbortSignal) =>
    soft<RecordingStats>('/api/recordings/stats', s),
  storage: (s?: AbortSignal) =>
    soft<StorageSettings>('/api/settings/storage', s),
  selectedModel: (s?: AbortSignal) =>
    soft<SelectedModel>('/api/models/selected', s),
  nominalCapacity: (s?: AbortSignal) =>
    soft<{ nominalKwh?: number | null }>('/api/performance/soh/nominal', s),
  soh: (s?: AbortSignal) => soft<SohStatus>('/api/performance/soh', s),
  manifest: (s?: AbortSignal) => soft<ModelManifest>('/api/models/manifest', s),
  parkingDelta: (s?: AbortSignal) =>
    soft<ParkingDelta>('/api/performance/parking-delta?maxAgeHours=72', s),
  lastCharge: (s?: AbortSignal) =>
    soft<LastCharge>('/api/performance/last-charge?hoursBack=24', s),
  newestSentry: (s?: AbortSignal) =>
    soft<{
      warming?: boolean;
      indexUnavailable?: boolean;
      recordings?: { timestamp?: number }[];
    }>('/api/recordings?page=1&pageSize=1&type=sentry', s),
  aiInsight: (lang: string, s?: AbortSignal) =>
    soft<AiInsightReply>(
      `/api/genai/insights/dashboard?lang=${encodeURIComponent(lang)}`,
      s,
    ),
};

/**
 * A vehicle dialog write (DashboardFragment.postJsonResult): null when the reply's `okKey` is true, otherwise the
 * daemon's error, "HTTP n", or `networkError` when the car did not answer.
 */
export async function postVehicle(
  path: string,
  body: unknown,
  okKey: 'ok' | 'success',
  networkError: string,
): Promise<string | null> {
  try {
    const r = await apiPost<Record<string, unknown>>(path, body);
    if (r?.[okKey] === true) return null;
    const error = typeof r?.error === 'string' ? r.error : '';
    return error || networkError;
  } catch (e) {
    const m = (e as Error)?.message?.match(/HTTP \d+/);
    return m ? m[0] : networkError;
  }
}
