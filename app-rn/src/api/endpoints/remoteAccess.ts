// Shared: /api/remote-access calls (Proximity). The car writes its texts in English and adds a code beside
// each one; serverText puts them in the app's language.
import { tr } from '@i18n/useT';
import { apiRaw } from '@api/client';

type UnlockTrigger = 'near' | 'away_to_near';

export interface PhoneProfile {
  address: string;
  name?: string;
  enabled?: boolean;
  nearThreshold?: number | null;
  awayThreshold?: number | null;
}

/** What the car stores. Times are in milliseconds. */
export interface ProximityConfig {
  enabled?: boolean;
  advancedMode?: boolean;
  phones?: PhoneProfile[];
  /** The phone the page last showed; the only one before several were possible. */
  deviceAddress?: string;
  deviceName?: string;
  nearThreshold?: number;
  awayThreshold?: number;
  windowMs?: number;
  dwellMs?: number;
  nearWindowMs?: number;
  nearDwellMs?: number;
  staleMs?: number;
  cooldownMs?: number;
  relockGraceMs?: number;
  postLockQuietMs?: number;
  confirmWithVehicle?: boolean;
  cloudFallback?: boolean;
  dryRun?: boolean;
  unlockEnabled?: boolean;
  lockEnabled?: boolean;
  unlockTrigger?: UnlockTrigger;
  keyFobEnabled?: boolean;
  keyFobUnlockTrigger?: UnlockTrigger;
  keyFobLockEnabled?: boolean;
  keyFobLockWindowMs?: number;
  keyFobLockSamples?: number;
  lockWaitsForKeyAbsence?: boolean;
  phonePriority?: boolean;
  lockWithKeyInside?: boolean;
  keyFobD50fExperiment?: boolean;
  keyFobD50fLock?: boolean;
  /** Writes what the key's receiver hears to the log; changes nothing else. */
  keyFobDi5Probe?: boolean;
  /** A phone that just disconnects doesn't count as gone. */
  sealion7RequireAwayBeforeDisconnect?: boolean;
  /** The phone also locks a car left on in Park, and opens it again on return. */
  sealion7PoweredParked?: boolean;
  poweredParkedReturnUnlock?: boolean;
  /** The phone opens the car while it heats up for a trip; through the cloud when it can't itself. */
  preheatPhoneUnlock?: boolean;
  preheatCloudUnlock?: boolean;
  restrictLockToOutsideSafeZones?: boolean;
  restrictUnlockToOutsideSafeZones?: boolean;
  parkedBluetoothSafeZoneEnabled?: boolean;
  proximitySafeZoneIds?: string[];
  keepBluetoothOn?: boolean;
  parkedPhoneAudioOff?: boolean;
  notifyPush?: boolean;
  notifyTelegram?: boolean;
}

/** One phone as the car last heard it. */
export interface PhoneSignal {
  deviceAddress?: string;
  deviceName?: string;
  state?: string;
  candidate?: string;
  reason?: string;
  connected?: boolean;
  connectionKnown?: boolean;
  radioOn?: boolean;
  radioReadKnown?: boolean;
  evidenceKind?: string;
  rawRssi?: number | null;
  filteredRssi?: number | null;
  arrivalFilteredRssi?: number | null;
  departureFilteredRssi?: number | null;
  filterKind?: string;
  ageMs?: number;
  timestampMs?: number;
  sampleCount?: number;
  nearSampleCount?: number;
  nearStableForMs?: number;
  stableForMs?: number;
  disconnectedForMs?: number;
  disconnectionSampleCount?: number;
  armed?: boolean;
  reconnect?: {
    reason?: string;
    beaconRegistered?: boolean;
    beaconAgeMs?: number;
  };
}

/** The search for a key inside the car. */
export interface KeyPresence {
  active?: boolean;
  fresh?: boolean;
  state?: string;
  reason?: string;
  departureKnown?: boolean;
  armed?: boolean;
  lastObservationAgeMs?: number;
  heartbeatAgeMs?: number;
  scopeAgeMs?: number;
  sampleCount?: number;
  requiredSamples?: number;
  absentForMs?: number;
  windowMs?: number;
}

interface KeyFob {
  active?: boolean;
  registered?: boolean;
  tableRegistered?: boolean;
  fresh?: boolean;
  state?: string;
  lastKnownState?: string;
  lastValidEventAgeMs?: number;
  lastMask?: number;
  reason?: string;
  sourceStatus?: string;
  keyInsideLocked?: boolean;
  presence?: KeyPresence;
}

export interface BluetoothRadio {
  /** 10 off, 11 turning on, 12 on, 13 turning off. */
  state?: number;
  ageMs?: number;
  maxAgeMs?: number;
  available?: boolean;
  fresh?: boolean;
  status?: string;
}

interface Geofence {
  enabled?: boolean;
  state?: string;
  /** parked: the position saved when the car was parked, which has no age limit. */
  position?: string;
  fixAgeMs?: number;
  maxFixAgeMs?: number;
  accuracyMeters?: number;
  maxAccuracyMeters?: number;
  lock?: { restricted?: boolean; allowed?: boolean };
  unlock?: { restricted?: boolean; allowed?: boolean };
  selectedZones?: { missing?: boolean }[];
}

/** Texts come as <field> with an optional <field>Key and arguments (see serverText). */
export interface ProximityEvent {
  type?: string;
  action?: string;
  result?: string;
  message?: string;
  timestampMs?: number;
}

export interface ProximityStatus {
  config?: ProximityConfig;
  /** What was saved, when Basic mode runs something else. */
  savedConfig?: ProximityConfig;
  /** False is unsupported; left out counts as supported. */
  capabilities?: {
    bluetooth?: boolean;
    keyFob?: boolean;
    keyFobLock?: boolean;
    bluetoothReconnect?: boolean;
    /** This car detects only: it never locks or unlocks. */
    actionsLocked?: boolean;
    keyFobD50fExperiment?: boolean;
    keyFobDi5Probe?: boolean;
    sealion7WalkAwaySupported?: boolean;
    sealion7PoweredParkedSupported?: boolean;
    /** What it can read and do then: 'available', or what is missing. */
    poweredCabinAccess?: string;
    preheatPhoneUnlock?: boolean;
  };
  signals?: PhoneSignal[];
  signal?: PhoneSignal;
  keyFob?: KeyFob;
  runtime?: {
    active?: boolean;
    reason?: string;
    cleanupPending?: boolean;
    /** The car app reported a moment ago. */
    collectorFresh?: boolean;
    bluetoothRuntime?: {
      state?: number;
      safeZoneDisabled?: boolean;
      bluetoothEnabled?: boolean;
      radioOwned?: boolean;
    };
  };
  safeZones?: Geofence;
  parkedBluetooth?: {
    safeZoneDisableRequested?: boolean;
    departureOnly?: boolean;
    walkAwayLockConfirmed?: boolean;
  };
  bluetooth?: BluetoothRadio;
  events?: ProximityEvent[];
  lastAction?: {
    action?: string;
    status?: string;
    timestampMs?: number;
    reason?: string;
    reasonKey?: string;
  };
  /** What keeps it from working while parked, whatever is set here. */
  blockedBy?: string;
  vehicleOn?: boolean;
  /** The car heats up for a trip and the phones are judged meanwhile. */
  preheatUnlockActive?: boolean;
  /** Changes when the car's service restarts; sequence starts over then. */
  sessionId?: string;
  sequence?: number;
}

export interface PairedDevice {
  address: string;
  name?: string;
}

export interface SafeZone {
  id: string;
  name?: string;
  radiusM?: number;
}

export type BleProbeStatus =
  | 'observed'
  | 'no_signal'
  | 'invalid_uuid'
  | 'monitoring_on'
  | 'busy'
  | 'unavailable'
  | 'failed';

/** message is ready to show. */
export class ProximityError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

const CODE = /^[a-z0-9_]+$/;
const DOORS: Record<string, string> = {
  'front-left door': 'front_left',
  'front-right door': 'front_right',
  'rear-left door': 'rear_left',
  'rear-right door': 'rear_right',
  hood: 'hood',
  trunk: 'trunk',
};

const coded = (key: string, vars: object, english: string) =>
  tr(`remote_access.server.${key}`, { ...vars, defaultValue: english });

const doorList = (text: string) =>
  text
    .split(', ')
    .map(item => {
      const m = /^(.+) (open|unknown)$/.exec(item);
      const door = m && DOORS[m[1]];
      return door ? coded(`door_${door}_${m[2]}`, {}, item) : item;
    })
    .join(', ');

type Item = Record<string, unknown>;

/** The text in item[field], translated through the code beside it when there is one. */
export function serverText(
  item: object | null | undefined,
  field: string,
  fallback = '',
): string {
  const it = (item ?? {}) as Item;
  const english = (it[field] as string) || fallback;
  const key = it[`${field}Key`];
  if (typeof key !== 'string' || !CODE.test(key)) return english;
  const keys = (it[`${field}ArgKeys`] ?? {}) as Item;
  const codes = (it[`${field}ArgCodes`] ?? {}) as Record<string, Item>;
  const vars: Record<string, string> = {};
  for (const [name, raw] of Object.entries(
    (it[`${field}Args`] ?? {}) as Item,
  )) {
    const value = raw == null ? '' : String(raw);
    const code = keys[name];
    const nested = codes[name];
    if (name === 'doors') vars[name] = doorList(value);
    else if (typeof code === 'string' && CODE.test(code))
      vars[name] = coded(code, {}, value);
    else if (nested && typeof nested === 'object')
      vars[name] = serverText(
        {
          text: value,
          textKey: nested.key,
          textArgs: nested.args,
          textArgKeys: nested.argKeys,
        },
        'text',
      );
    else vars[name] = value;
  }
  return coded(key, vars, english);
}

async function call<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const r = await apiRaw<T & { success?: boolean }>(path, {
    method: body === undefined ? 'GET' : 'POST',
    body,
    signal,
  }).catch(() => {
    throw new ProximityError(tr('offline.car_unreachable'));
  });
  if (!r.ok || !r.data || r.data.success === false)
    throw new ProximityError(
      serverText(
        r.data,
        'error',
        tr('remote_access.request_failed', { status: r.status }),
      ),
      r.status,
    );
  return r.data;
}

const API = '/api/remote-access';

/** With `after`, the car answers when something changed since, or after 12 seconds. */
export const getProximity = (after?: number, signal?: AbortSignal) =>
  call<ProximityStatus>(
    `${API}/status${after === undefined ? '' : `?after=${after}`}`,
    undefined,
    signal,
  );
export const saveProximity = (config: ProximityConfig) =>
  call<ProximityStatus>(`${API}/config`, config);
export const getPairedDevices = async () =>
  (await call<{ devices?: PairedDevice[] }>(`${API}/devices`)).devices ?? [];
/** The selected phone's signal where it is now. */
export const captureSignal = (side: 'near' | 'away', deviceAddress: string) =>
  call<{ value?: number; sampleCount?: number }>(`${API}/calibrate`, {
    side,
    deviceAddress,
  });
export const probeBle = (serviceUuid: string) =>
  call<{ status?: BleProbeStatus; rssi?: number; sampleCount?: number }>(
    `${API}/ble-probe`,
    { serviceUuid },
  );
export const getSafeZones = async () =>
  (await call<{ zones?: SafeZone[] }>('/api/surveillance/safe-locations'))
    .zones;
