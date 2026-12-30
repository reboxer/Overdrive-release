// Browser: the car API calls only the browser's Dashboard makes. The rest are in dashboard.ts.
import { apiChange, apiGet } from '@api/client';
import type { ChargingStatus, VehicleStatus } from './dashboard';
import type { VehicleState } from './vehicleControl';

interface GpsStatus {
  hasLocation?: boolean;
  lat?: number;
  lng?: number;
  heading?: number;
  /** m/s */
  speed?: number;
  accuracy?: number;
  lastUpdate?: number;
  ageMs?: number;
  fixAgeMs?: number;
  isMoving?: boolean;
  isStale?: boolean;
  isCached?: boolean;
  isFixStale?: boolean;
}

/** The clip being recorded now. */
interface ClipStatus {
  elapsedMs?: number;
  durationMs?: number;
  rotationPending?: boolean;
  audio?: boolean;
  layout?: string;
  kind?: string;
}

export interface NetworkStatus {
  type?: string;
  ssid?: string;
  ip?: string;
  /** 0-100 */
  signal?: number;
  rssiDbm?: number;
}

export interface BluetoothRadio {
  /** Android's BluetoothAdapter state. */
  state?: number;
  status?: string;
  available?: boolean;
  fresh?: boolean;
  ageMs?: number;
  maxAgeMs?: number;
}

export interface AutoStart {
  state?: string;
  auto?: boolean;
  checkedAt?: number;
  reapply?: string;
}

export interface CarStatus extends VehicleStatus {
  appVersion?: string;
  deviceId?: string;
  acc?: boolean;
  gear?: string;
  gpuSurveillance?: boolean;
  safeZoneSuppressed?: boolean;
  inSafeZone?: boolean;
  safeZoneName?: string;
  genAiDashboardEnabled?: boolean;
  autoStartObservation?: AutoStart | null;
  recordingStatus?: {
    isRecording?: boolean;
    accOn?: boolean;
    gear?: string;
    clip?: ClipStatus | null;
  };
  charging?: ChargingStatus & {
    socPercent?: number | null;
    gunConnected?: boolean;
  };
  battery?: { voltage?: number | null; available?: boolean; isStale?: boolean };
  gps?: GpsStatus;
  network?: NetworkStatus;
  bluetooth?: BluetoothRadio;
}

export interface CarState extends VehicleState {
  doorOpen?: Partial<
    Record<'lf' | 'rf' | 'lr' | 'rr' | 'hood' | 'trunk', boolean>
  >;
  odometer?: { totalKm?: number; evKm?: number; hevKm?: number };
  climate?: VehicleState['climate'] & { insideTempC?: number };
}

interface ParkingNow {
  success?: boolean;
  current?: {
    open?: boolean;
    startedMs?: number;
    clockUntrusted?: boolean;
    energy?: { live?: boolean; socDelta?: number; kwh?: number };
  } | null;
}

interface WifiReply {
  success?: boolean;
  enabled?: boolean;
  /** false: kept off while parked. */
  autoEnable?: boolean;
  /** Joining a saved network from here works on this car. */
  manualJoinAvailable?: boolean;
}

export interface SavedWifi {
  id: number;
  ssid: string;
  openOrLegacy?: boolean;
  /** A secured one has the same name: only the car can tell them apart. */
  ambiguous?: boolean;
  inRange?: boolean;
}

export const getCarStatus = (signal?: AbortSignal) =>
  apiGet<CarStatus>('/status', signal);
export const getCarState = (signal?: AbortSignal) =>
  apiGet<CarState>('/api/vehicle/state', signal);
export const getParkingNow = () => apiGet<ParkingNow>('/api/parking/current');
export const getWifi = () => apiGet<WifiReply>('/api/network/wifi');
export const setWifi = (enabled: boolean) =>
  apiChange('POST', '/api/network/wifi', { enabled });
/** A POST: the names are the owner's, so it asks for the fingerprint like a change. */
export const getSavedWifi = (signal: AbortSignal) =>
  apiChange<{ networks: SavedWifi[]; code: string; message: string }>(
    'POST',
    '/api/network/wifi/saved',
    {},
    signal,
  );
export const joinWifi = (
  { id, ssid, openOrLegacy }: SavedWifi,
  signal: AbortSignal,
) =>
  apiChange<{ code: string; message: string }>(
    'POST',
    '/api/network/wifi/connect',
    { id, ssid, openOrLegacy },
    signal,
  );
export const setRangeFirst = (personalizedRangeFirst: boolean) =>
  apiChange<{ personalizedRangeFirst: boolean }>(
    'POST',
    '/api/settings/range-display',
    { personalizedRangeFirst },
  );
