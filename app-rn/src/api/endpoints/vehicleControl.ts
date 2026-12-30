// Shared: /api calls for vehicle control.
import { tr } from '@i18n/useT';
import { apiGet, apiRaw } from '@api/client';
import type { CommandReply } from './quickControls';

export type Reply<T = object> = CommandReply & {
  success: boolean;
  code?: string;
  path?: string;
} & Partial<T>;

/** Never rejects: no usable answer is a failure in the car's own form. */
export async function post<T = object>(
  path: string,
  body: object = {},
): Promise<Reply<T>> {
  try {
    const { data } = await apiRaw<Reply<T>>(path, { method: 'POST', body });
    if (data) return { ...data, success: data.success === true };
  } catch {
    // Falls through: the car didn't answer.
  }
  return {
    success: false,
    code: 'car_unreachable',
    error: tr('offline.car_unreachable'),
  } as Reply<T>;
}

export const command = <T = object>(name: string, body?: object) =>
  post<T>(`/api/vehicle/${name}`, body);

export const AREAS = ['lf', 'rf', 'lr', 'rr', 'sunroof', 'sunshade'] as const;
export type Area = (typeof AREAS)[number];

export interface TyreCorner {
  available?: boolean;
  kPa?: number;
  psi?: number;
  temperatureC?: number;
  pressureState?: number;
  airLeakState?: number;
  signalState?: number;
}
export interface TyreLimits {
  frontLow: number;
  frontHigh: number;
  rearLow: number;
  rearHigh: number;
  criticalLow: number;
}
export const CORNERS = ['fl', 'fr', 'rl', 'rr'] as const;
export type Corner = (typeof CORNERS)[number];

export interface VehicleState {
  success?: boolean;
  dilink5?: boolean;
  iviRebootAvailable?: boolean;
  /** 1 locked, 2 unlocked. */
  doors?: Partial<Record<Area | 'overall', number>> & {
    scope?: string;
    source?: string;
  };
  windows?: Partial<Record<Area, number>>;
  windowOpen?: Partial<Record<Area, boolean>>;
  trunk?: { open?: boolean };
  lights?: {
    ambientColour?: number;
    ambientOptions?: string[];
    readingLight?: boolean;
    dayTimeLight?: boolean;
  };
  adas?: { speedLimitWarning?: boolean };
  setting?: { childPresenceDetection?: boolean };
  seats?: {
    heat?: number[];
    cool?: number[];
    coolTopLevel?: number;
    /** 3 on a seat whose heater has a third level. */
    heatTopLevel?: number;
    ventilatedSupported?: boolean;
    ventilatedSupportedBySeat?: boolean[];
    heatSupportedBySeat?: boolean[];
    rightHandDrive?: boolean;
    steeringHeatSupported?: boolean;
    steeringHeat?: boolean;
    memorySupported?: boolean;
  };
  climate?: {
    acOn?: boolean;
    remoteClimateActive?: boolean;
    fanLevel?: number;
    setpointDriver?: number;
  };
  tyres?: Partial<Record<Corner, TyreCorner>> & {
    limits?: Partial<TyreLimits>;
  };
  batteryHeatStatus?: string;
  batteryHeat?: boolean;
  batteryHeatObservedAtMs?: number;
}

export const getVehicleState = () => apiGet<VehicleState>('/api/vehicle/state');

export const getCloudLock = () =>
  apiGet<{
    success?: boolean;
    status?: { lockState?: string; lastMessageAge?: number };
  }>('/api/vehicle/cloud-lock');

interface ChargingSchedule {
  success?: boolean;
  supported?: boolean;
  enabled?: boolean | null;
  startChargeTime?: string | null;
  /** HH:MM, or "full". */
  endChargeTime?: string | null;
  /** s once, e every day, or day numbers (0 Monday) joined by commas. */
  chargeWay?: string | null;
}
export const getChargingSchedule = () =>
  apiGet<ChargingSchedule>('/api/vehicle/charging-schedule');

export interface ChargeCap {
  success?: boolean;
  supported?: boolean | null;
  percent?: number | null;
  enabled?: boolean | null;
  minimumPercent?: number;
  maximumPercent?: number;
}
export const getChargeCap = () => apiGet<ChargeCap>('/api/vehicle/charge-cap');

export interface AcCurrent {
  success?: boolean;
  supported?: boolean;
  available?: boolean;
  /** 1-5: 6, 8, 10, 16 A, most. */
  state?: number | null;
}
export const getAcCurrent = () =>
  apiGet<AcCurrent>('/api/vehicle/ac-charge-current-limit');

export interface V2l {
  success?: boolean;
  supported?: boolean;
  state?: string;
  adapterConnected?: boolean;
  remainingMinutes?: number;
}
export const getV2l = () => apiGet<V2l>('/api/vehicle/v2l');

export interface Camp {
  success?: boolean;
  camp: {
    enabled: boolean;
    source?: 'v2l' | 'socket' | 'both';
    lightsOff?: boolean;
    interiorOff?: boolean;
    welcomeOff?: boolean;
    screenOff?: boolean;
    climateOff?: boolean;
    keepV2lOn?: boolean;
    minSocPercent: number;
    active?: boolean;
    /** What it switched off and still has to put back. */
    applied?: unknown[];
    note?: string;
  };
  v2l: V2l & { socPercent?: number | null };
  socket?: { parked?: boolean; parkReason?: string | null };
}

export const getCamp = () => apiGet<Camp>('/api/vehicle/camp');

export interface ClimateBookings {
  success?: boolean;
  supported?: boolean;
  bookingsUnavailable?: boolean;
  emptyBookingsMayBeStale?: boolean;
  bookings?: { listInfo?: Record<string, unknown>[] };
}
export const getClimateBookings = () =>
  apiGet<ClimateBookings>('/api/vehicle/climate-schedule');

export interface EngineSound {
  success?: boolean;
  avasAvailable?: boolean;
  supported?: boolean;
  on?: boolean;
  preset?: number;
}
export const getEngineSound = () =>
  apiGet<EngineSound>('/api/audio/engine-sound');

export interface RemoteKeyDiag {
  frameFormat: 'fixed' | 'dynamic';
  mcuReadyGate: boolean;
  mcuStatus?: number;
  localRailEnabled?: boolean;
}
const DIAG = '/api/debug/remote-key';

/** Reads it, or with a change saves it; rejects unless the car says what is stored. */
export async function remoteKeyDiag(
  change?: Pick<RemoteKeyDiag, 'frameFormat' | 'mcuReadyGate'>,
): Promise<RemoteKeyDiag> {
  const { ok, data } = await apiRaw<RemoteKeyDiag & { success?: boolean }>(
    DIAG,
    change && { method: 'POST', body: change },
  );
  if (
    !ok ||
    data?.success !== true ||
    typeof data.frameFormat !== 'string' ||
    typeof data.mcuReadyGate !== 'boolean'
  )
    throw new Error(DIAG);
  return data;
}
