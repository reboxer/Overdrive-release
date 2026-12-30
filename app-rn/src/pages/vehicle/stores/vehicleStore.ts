// Shared: what the car reports to vehicle control, and how its commands are sent and answered.
import { create } from 'zustand';
import { getRemotePaths } from '@api/endpoints/quickControls';
import {
  AREAS,
  command,
  getCloudLock,
  getVehicleState,
  type Area,
  type Reply,
  type TyreCorner,
  type Corner,
  type TyreLimits,
  type VehicleState,
} from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { showDialog } from '@components/dialog/dialog';
import { showToast } from '@platform/toast';
import { navigateTo } from './navigate';

type CloudState = 'checking' | 'connected' | 'not_configured' | 'unavailable';

interface Vehicle {
  /** The car has answered (or failed to) once. */
  asked: boolean;
  /** null: not known. */
  locked: boolean | null;
  lockScope: 'vehicle' | 'driver_door' | 'unknown';
  /** Marked on the 3D car. */
  unlockedDoors: Area[];
  trunkOpen: boolean;
  /** Percent open, -1 unknown. */
  windows: Record<Area, number>;
  windowOpen: Record<Area, boolean | null>;
  /** Where a window was last sent, until the car says where it is. */
  windowTarget: Partial<Record<Area, number>>;
  acOn: boolean;
  temp: number;
  fan: number;
  heat: number[];
  cool: number[];
  coolTop: number;
  heatTop: number;
  heatMissing: boolean[];
  coolMissing: boolean[];
  rhd: boolean;
  wheel: boolean;
  wheelMissing: boolean;
  memoryMissing: boolean;
  drl: boolean;
  cabin: boolean;
  /** 1-based into ambientOptions. */
  ambient: number;
  ambientOptions: string[];
  slw: boolean;
  /** The car doesn't say whether it is on. */
  slwUnknown: boolean;
  cpd: boolean;
  tyres: Partial<Record<Corner, TyreCorner>> | null;
  tyreLimits: TyreLimits;
  system: boolean;
  batteryHeat: 'on' | 'off' | 'completed' | 'unknown';
  batteryHeatPending: boolean;
  cloud: CloudState;
  /** The car's own remote key can lock, unlock and flash without the cloud. */
  localKey: boolean;
  /** Buttons whose command is under way. */
  pending: Record<string, boolean>;
}

const every = <T>(v: T) =>
  Object.fromEntries(AREAS.map(a => [a, v])) as Record<Area, T>;

export const useVehicle = create<Vehicle>(() => ({
  asked: false,
  locked: null,
  lockScope: 'unknown',
  unlockedDoors: [],
  trunkOpen: false,
  windows: every(-1),
  windowOpen: every<boolean | null>(null),
  windowTarget: {},
  acOn: false,
  temp: 22,
  fan: 3,
  heat: [0, 0],
  cool: [0, 0],
  coolTop: 2,
  heatTop: 2,
  heatMissing: [false, false],
  coolMissing: [false, false],
  rhd: false,
  wheel: false,
  wheelMissing: false,
  memoryMissing: false,
  drl: false,
  cabin: false,
  ambient: 1,
  ambientOptions: [],
  slw: false,
  slwUnknown: false,
  cpd: false,
  tyres: null,
  tyreLimits: {
    frontLow: 234,
    frontHigh: 310,
    rearLow: 234,
    rearHigh: 310,
    criticalLow: 152,
  },
  system: false,
  batteryHeat: 'unknown',
  batteryHeatPending: false,
  cloud: 'checking',
  localKey: false,
  pending: {},
}));
const get = useVehicle.getState;
const set = useVehicle.setState;

// ---- Values the user just changed: a reading asked for before the car answered must not undo them.

type Field = 'power' | 'temp' | 'fan' | 'seats' | 'wheel' | 'cabin' | 'ambient';
const changed: Record<Field, number> = {
  power: 0,
  temp: 0,
  fan: 0,
  seats: 0,
  wheel: 0,
  cabin: 0,
  ambient: 0,
};
const waiting = new Set<Field>();
const heldUntil: Partial<Record<Field, number>> = {};

export const hold = (field: Field, ms: number) =>
  void (heldUntil[field] = Date.now() + ms);

/** Shows a change at once, sends it, and takes it back if the car refuses. Only the newest one counts. */
export async function change(
  field: Field,
  next: Partial<Vehicle>,
  send: () => Promise<Reply>,
  told: (r: Reply) => void,
) {
  const before = get();
  const undo = Object.fromEntries(
    Object.keys(next).map(k => [k, before[k as keyof Vehicle]]),
  ) as Partial<Vehicle>;
  const mine = ++changed[field];
  waiting.add(field);
  set(next);
  const reply = await send();
  if (mine !== changed[field]) return;
  waiting.delete(field);
  if (!reply.success) {
    set(undo);
    readState();
  }
  told(reply);
}

// ---- Reading the car

const range = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && v >= min && v <= max;

let heatAskedAt = 0;
interface HeatRequest {
  on: boolean;
  accepted: boolean;
  timer?: Timer;
}
let heatWanted: HeatRequest | null = null;
type Timer = ReturnType<typeof setTimeout>;

function readBatteryHeat(s: VehicleState): Partial<Vehicle> {
  let status =
    s.batteryHeatStatus ??
    (typeof s.batteryHeat === 'boolean'
      ? s.batteryHeat
        ? 'on'
        : 'off'
      : 'unknown');
  if (!/^(on|off|completed)$/.test(status)) status = 'unknown';
  // Seen before it was asked for: it says nothing about the request.
  if (heatAskedAt && (Number(s.batteryHeatObservedAtMs) || 0) < heatAskedAt)
    status = 'unknown';
  if (
    heatWanted?.accepted &&
    (status === (heatWanted.on ? 'on' : 'off') || status === 'completed')
  ) {
    clearTimeout(heatWanted.timer);
    heatWanted = null;
  }
  return {
    batteryHeat: status as Vehicle['batteryHeat'],
    batteryHeatPending: !!heatWanted,
  };
}

function readLock(s: VehicleState): Partial<Vehicle> {
  const overall = s.doors?.overall;
  // Unknown right now: the last known lock stays.
  if (overall !== 1 && overall !== 2) return {};
  const scope =
    s.doors?.scope ?? (s.doors?.source === 'ota' ? 'driver_door' : 'vehicle');
  return {
    locked: overall === 1,
    lockScope: scope === 'driver_door' ? 'driver_door' : 'vehicle',
  };
}

let readings = 0;
let shown = 0;

export async function readState() {
  const mine = ++readings;
  const stamps = { ...changed };
  let s: VehicleState;
  try {
    s = await getVehicleState();
  } catch {
    set({ asked: true });
    return;
  }
  if (mine < shown) return;
  shown = mine;
  const system = s.iviRebootAvailable === true || s.dilink5 === true;
  const next: Partial<Vehicle> = {
    asked: true,
    system,
    ...readBatteryHeat(s),
  };
  if (!s.success) return set(next);
  const free = (f: Field) =>
    !waiting.has(f) &&
    stamps[f] === changed[f] &&
    (heldUntil[f] ?? 0) <= Date.now();
  Object.assign(next, readLock(s));
  if (s.doors)
    next.unlockedDoors = AREAS.slice(0, 4).filter(a => s.doors?.[a] === 2);
  if (s.windows) {
    next.windows = every(-1);
    next.windowOpen = every<boolean | null>(null);
    next.windowTarget = { ...get().windowTarget };
    for (const a of AREAS) {
      const v = s.windows[a];
      if (range(v, 0, 100)) {
        next.windows[a] = v;
        delete next.windowTarget[a];
      }
      next.windowOpen[a] =
        s.windowOpen?.[a] ?? (range(v, 0, 100) ? v > 0 : null);
    }
  }
  if (typeof s.trunk?.open === 'boolean') next.trunkOpen = s.trunk.open;
  const c = s.climate;
  if (c) {
    if (free('power')) {
      if (c.remoteClimateActive === true) next.acOn = true;
      else if (c.acOn !== undefined) next.acOn = c.acOn;
    }
    if (free('fan') && range(c.fanLevel, 1, 7)) next.fan = c.fanLevel;
    if (free('temp') && range(c.setpointDriver, 17, 33))
      next.temp = c.setpointDriver;
  }
  const l = s.lights;
  if (l) {
    next.drl = !!l.dayTimeLight;
    if (l.ambientOptions) next.ambientOptions = l.ambientOptions;
    if (free('ambient') && typeof l.ambientColour === 'number')
      next.ambient = l.ambientColour;
    if (free('cabin') && typeof l.readingLight === 'boolean')
      next.cabin = l.readingLight;
  }
  if (s.adas) next.slw = !!s.adas.speedLimitWarning;
  next.slwUnknown =
    s.dilink5 === true && typeof s.adas?.speedLimitWarning !== 'boolean';
  if (s.setting) next.cpd = !!s.setting.childPresenceDetection;
  const seats = s.seats;
  if (seats) {
    if (free('seats')) {
      if (seats.heat) next.heat = seats.heat;
      if (seats.cool) next.cool = seats.cool;
    }
    if (free('wheel') && typeof seats.steeringHeat === 'boolean')
      next.wheel = seats.steeringHeat;
    if (seats.heatTopLevel) next.heatTop = seats.heatTopLevel === 3 ? 3 : 2;
    if (seats.coolTopLevel) next.coolTop = seats.coolTopLevel === 3 ? 3 : 2;
    next.rhd = seats.rightHandDrive === true;
    next.coolMissing = [0, 1].map(i =>
      seats.ventilatedSupportedBySeat
        ? seats.ventilatedSupportedBySeat[i] === false
        : seats.ventilatedSupported === false,
    );
    next.heatMissing = [0, 1].map(
      i => seats.heatSupportedBySeat?.[i] === false,
    );
    next.wheelMissing = seats.steeringHeatSupported === false;
    next.memoryMissing = seats.memorySupported === false;
  }
  if (s.tyres) {
    next.tyres = s.tyres;
    const limits = Object.entries(s.tyres.limits ?? {}).filter(
      ([, v]) => typeof v === 'number' && v > 0,
    );
    if (limits.length)
      next.tyreLimits = { ...get().tyreLimits, ...Object.fromEntries(limits) };
  }
  set(next);
}

export async function readCloud() {
  try {
    const { cloud, localKey } = await getRemotePaths();
    set({ cloud: cloud ? 'connected' : 'not_configured', localKey });
  } catch {
    set({ cloud: 'unavailable' });
  }
}

const STALE_S = 60;

/** The cloud's word on the lock, for cars that don't tell it themselves. */
export async function readCloudLock(again = true): Promise<void> {
  try {
    const { success, status } = await getCloudLock();
    if (!success || !status) return;
    const { locked, lockScope } = get();
    const own = locked !== null && lockScope === 'vehicle';
    const age = status.lastMessageAge;
    const stale =
      status.lockState === 'unknown' ||
      age === -1 ||
      (typeof age === 'number' && age > STALE_S);
    if (own) return;
    if (
      !(stale && locked !== null) &&
      (status.lockState === 'locked' || status.lockState === 'unlocked')
    )
      set({ locked: status.lockState === 'locked', lockScope: 'vehicle' });
    if (stale && again) setTimeout(() => readCloudLock(false), 3000);
  } catch {
    // Asked again in half a minute.
  }
}

// ---- Commands

const PATHS: Record<string, string> = {
  cloud: 'path_cloud',
  local: 'path_local',
  'cloud-then-local': 'path_cloud_then_local',
  'local-then-cloud': 'path_local_then_cloud',
};
const NOT_FAILURES = ['auth_required', 'rate_limited'];
const NOT_ERRORS = ['step_up_busy', 'step_up_cancelled'];

/** Says how a command went, in the car's words when it has some. */
export function tell(r: Reply, done?: string, failed?: string) {
  let text =
    r.message ||
    (r.success
      ? done
      : r.error || failed || tr('vehicle_control.cloud_failed'));
  if (!text) return;
  const path = r.success && r.path ? PATHS[r.path] : undefined;
  if (path) text += ` · ${tr(`vehicle_control.${path}`)}`;
  showToast(
    text,
    r.success
      ? 'success'
      : NOT_FAILURES.includes(r.outcome ?? '') ||
        NOT_ERRORS.includes(r.code ?? '')
      ? 'info'
      : 'error',
  );
}

/** Dims a button while its command is under way. */
export async function during<T>(button: string, work: Promise<T>): Promise<T> {
  const mark = (on: boolean) =>
    set(s => ({ pending: { ...s.pending, [button]: on } }));
  mark(true);
  try {
    return await work;
  } finally {
    mark(false);
  }
}

export async function askForCloud() {
  const id = await showDialog({
    title: tr('vehicle.cloud_required'),
    message: tr('vehicle.cloud_required_text'),
    actions: [
      { id: 'ok', label: tr('vehicle.got_it') },
      {
        id: 'connect',
        label: tr('vehicle.cloud_connect_cta'),
        primary: true,
      },
    ],
  });
  if (id === 'connect') navigateTo('bydCloud');
}

/** While the cloud's state isn't known the command is tried: the car answers for itself. */
const cloudMissing = (s: Vehicle) =>
  s.cloud === 'not_configured' || s.cloud === 'unavailable';
export const lacksCloud = cloudMissing;
export const lacksKey = (s: Vehicle) => cloudMissing(s) && !s.localKey;

export function needCloud(): boolean {
  if (get().cloud === 'connected') return true;
  askForCloud();
  return false;
}
export function needCloudOrKey(): boolean {
  return get().localKey || needCloud();
}

/** The car's own key failed and there is no cloud to fall back on: offers to connect it. */
export function offerCloud(r: Reply) {
  if (
    r.success ||
    get().cloud === 'connected' ||
    r.outcome === 'blocked_driving' ||
    r.code === 'car_unreachable' ||
    r.code?.startsWith('step_up_')
  )
    return;
  askForCloud();
}

export async function askBatteryHeat(on: boolean) {
  if (heatWanted || !needCloud()) return;
  const mine: HeatRequest = { on, accepted: false };
  heatWanted = mine;
  mine.timer = setTimeout(() => {
    if (heatWanted !== mine) return;
    heatWanted = null;
    set({
      batteryHeatPending: false,
      ...(mine.accepted ? {} : { batteryHeat: 'unknown' as const }),
    });
  }, 60000);
  set({ batteryHeatPending: true });
  const r = await command<{ requestedAtMs: number }>('battery-heat', {
    enabled: on,
  });
  if (heatWanted === mine) {
    if (r.success) {
      mine.accepted = true;
      heatAskedAt = Number(r.requestedAtMs) || 0;
      set({ batteryHeat: 'unknown' });
      readState();
    } else {
      clearTimeout(mine.timer);
      heatWanted = null;
      set({ batteryHeatPending: false });
    }
  }
  tell(r, tr('status.waiting_vehicle'));
}
