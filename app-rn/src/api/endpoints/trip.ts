// Shared: /api/trips calls (list, one trip, stats, range, settings).
import type { Period } from '@components/calendar/period';
import { apiDelete, apiGet, apiPost, apiRaw } from '@api/client';

/** One trip (TripRecord.toJson). List rows leave out telemetryFilePath and microMomentsJson. */
export interface Trip {
  id: number | string;
  startTime: number;
  endTime?: number;
  distanceKm?: number;
  durationSeconds?: number;
  socStart?: number;
  socEnd?: number;
  kwhStart?: number;
  kwhEnd?: number;
  energyUsedKwh?: number;
  signedEnergyKwh?: number;
  efficiencySocPerKm?: number;
  odometerStartKm?: number;
  odometerEndKm?: number;
  tripCost?: number;
  electricCost?: number;
  fuelCost?: number;
  litresUsed?: number;
  currency?: string;
  rateSource?: string;
  rateLabel?: string;
  elevationGainM?: number;
  gradientProfile?: string;
  fuelPctStart?: number;
  fuelPctEnd?: number;
  anticipationScore?: number;
  smoothnessScore?: number;
  speedDisciplineScore?: number;
  efficiencyScore?: number;
  consistencyScore?: number;
  telemetryFilePath?: string;
  avgSpeedKmh?: number;
  maxSpeedKmh?: number;
  /** The car's own meter gave the energy, so zero is a real reading. */
  energyMetered?: boolean;
  electricityRate?: number;
  elevationLossM?: number;
  extTempC?: number;
  startLat?: number;
  startLon?: number;
  isPhev?: boolean;
  fuelPricePerL?: number;
  iceDistanceKm?: number;
  iceSeconds?: number;
  microMomentsJson?: string;
}

/** The listed window. */
export type TripWindow = Period;

interface TripPage {
  trips?: Trip[];
  hasMore?: boolean;
  nextCursor?: string;
  error?: string;
}

/** Totals for the whole listed window (GET /api/trips/summary → period). */
export interface TripPeriod {
  tripCount?: number;
  totalDistanceKm?: number;
  totalDurationSeconds?: number;
  avgScore?: number | null;
  totalEnergyKwh?: number;
  totalSocDelta?: number;
  totalCost?: number;
  totalLitres?: number;
  anyPhev?: boolean;
}

export interface TripConfig {
  enabled?: boolean;
  electricityRate?: number;
  currency?: string;
  nominalKwh?: number;
  distanceUnit?: string;
  fuelUnit?: string;
  tankCapacityL?: number;
  fuelPricePerL?: number;
  isPhev?: boolean;
  lastChargeRate?: number;
  lastChargeCurrency?: string;
  lastChargeTariffLabel?: string;
}

/** One telemetry sample; `e` is ms since the start, `so` is 0 when the SoC was not read. */
export interface TripSample {
  t: number;
  e?: number;
  s?: number;
  a?: number;
  b?: number;
  so?: number;
  la?: number;
  lo?: number;
}

export interface SimilarTrips {
  count?: number;
  similar?: Trip[];
  stats?: {
    avgEfficiency?: number;
    avgDurationSeconds?: number;
    avgCost?: number;
    bestTripId?: number;
    worstTripId?: number;
  };
}

export interface DrivingDna {
  anticipation?: number;
  smoothness?: number;
  speedDiscipline?: number;
  efficiency?: number;
  consistency?: number;
  overall?: number;
}

export interface RangeEstimate {
  predictedRangeKm?: number;
  lowerBoundKm?: number;
  upperBoundKm?: number;
  sampleCount?: number;
  builtInRangeKm?: number;
  kwhPer100Km?: number;
  usableKwh?: number;
  socPercent?: number;
  tempC?: number;
  tempFactor?: number;
  basisKm?: number;
  liveSharePct?: number;
  calibration?: { sharePct?: number };
  calibrate?: {
    tripsRangeKm?: number;
    minRangeKm?: number;
    maxRangeKm?: number;
  };
}

export interface RangeReply {
  success?: boolean;
  reason?: string;
  range?: RangeEstimate | null;
  halFuelRangeKm?: number;
  fuelRange?: RangeEstimate | null;
  totalRangeKm?: number;
}

export const TRIP_PAGE_SIZE = 20;

const windowQuery = (w: TripWindow) =>
  'days' in w
    ? `days=${w.days}`
    : `from=${w.from}${w.to != null ? `&to=${w.to}` : ''}`;

export function getTrips(
  window: TripWindow,
  offset: number,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<TripPage> {
  let url = `/api/trips?${windowQuery(
    window,
  )}&limit=${TRIP_PAGE_SIZE}&offset=${offset}`;
  if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;
  return apiGet<TripPage>(url, signal);
}

export function getTripSummary(
  window: TripWindow,
  signal?: AbortSignal,
): Promise<{ period?: TripPeriod }> {
  return apiGet(`/api/trips/summary?${windowQuery(window)}`, signal);
}

/** Start times of the trips in the last `days` days (the calendar's dots). */
export async function getTripTimes(
  days: number,
  signal?: AbortSignal,
): Promise<number[]> {
  const page = await apiGet<TripPage>(
    `/api/trips?days=${days}&limit=300`,
    signal,
  );
  return (page.trips ?? []).map(t => t.startTime);
}

export interface TripConfigReply {
  config?: TripConfig;
}

export function getTripConfig(signal?: AbortSignal): Promise<TripConfigReply> {
  return apiGet('/api/trips/config', signal);
}

/** True only when the car says it saved the change. */
export async function saveTripConfig(
  change: Partial<TripConfig>,
): Promise<boolean> {
  try {
    const r = await apiPost<{ success?: boolean }>('/api/trips/config', change);
    return r.success === true;
  } catch {
    return false;
  }
}

export async function getTrip(
  id: Trip['id'],
  signal?: AbortSignal,
): Promise<Trip | null> {
  const r = await apiGet<{ trip?: Trip }>(`/api/trips/${id}`, signal);
  return r.trip ?? null;
}

export async function deleteTrip(id: Trip['id']): Promise<boolean> {
  const r = await apiDelete<{ success?: boolean }>(`/api/trips/${id}`);
  return r.success === true;
}

/** Empty when the car no longer has the drive's telemetry. */
export async function getTripTelemetry(
  id: Trip['id'],
  signal?: AbortSignal,
): Promise<TripSample[]> {
  const r = await apiRaw<{ telemetry?: TripSample[] }>(
    `/api/trips/${id}/telemetry`,
    { signal },
  );
  return (r.ok && r.data?.telemetry) || [];
}

export async function getTripGps(
  id: Trip['id'],
  signal?: AbortSignal,
): Promise<[number, number][]> {
  const r = await apiRaw<{ gps?: [number, number][] }>(`/api/trips/${id}/gps`, {
    signal,
  });
  return (r.ok && r.data?.gps) || [];
}

export async function getSimilarTrips(
  id: Trip['id'],
  signal?: AbortSignal,
): Promise<SimilarTrips | null> {
  const r = await apiRaw<SimilarTrips>(`/api/trips/${id}/similar`, { signal });
  return r.ok ? r.data : null;
}

/** Works out missing driving scores from the telemetry. */
export async function rescoreTrip(id: Trip['id']): Promise<boolean> {
  const r = await apiRaw<{ success?: boolean }>(`/api/trips/${id}/rescore`, {
    method: 'POST',
    body: {},
  });
  return r.ok && r.data?.success === true;
}

export async function getDrivingDna(
  signal?: AbortSignal,
): Promise<DrivingDna | null> {
  const r = await apiGet<{ dna?: DrivingDna | null }>(
    '/api/trips/dna?days=30',
    signal,
  );
  return r.dna ?? null;
}

export function getTripRange(signal?: AbortSignal): Promise<RangeReply> {
  return apiGet('/api/trips/range', signal);
}

export function saveRangeCalibration(rangeKm: number, kwhPer100Km: number) {
  return apiRaw<RangeReply>('/api/trips/range/calibration', {
    method: 'POST',
    body: { kwhPer100Km, rangeKm },
  });
}

export function removeRangeCalibration() {
  return apiRaw<RangeReply>('/api/trips/range/calibration', {
    method: 'DELETE',
  });
}

export type ExportFormat = 'gpx' | 'kml' | 'csv';

export const tripExportPath = (id: Trip['id'], format: ExportFormat) =>
  `/api/safekeep/export/trip?id=${id}&format=${format}`;
