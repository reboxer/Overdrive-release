// Shared: the rules being edited. They change nothing in the car until Save rules. Basic mode runs the default
// signal and timing values and keeps the owner's own (Advanced) ones for later.
import type {
  PhoneProfile,
  ProximityConfig,
  ProximityStatus,
} from '@api/endpoints/remoteAccess';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';

export const NEAR = -12;
export const AWAY = -24;
export const MAX_PHONES = 8;
export const MAX_ZONES = 10;

/** A text of this page. */
export const say = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`remote_access.${key}`, vars);

export interface DraftPhone {
  address: string;
  name: string;
  enabled: boolean;
  /** As typed. */
  near: string;
  away: string;
}

/** Seconds, as typed. */
interface Timing {
  window: string;
  dwell: string;
  nearWindow: string;
  nearDwell: string;
  cooldown: string;
  relockGrace: string;
  postLockQuiet: string;
  keyFobWindow: string;
}
export type TimingKey = keyof Timing;

/** The choices only Advanced mode offers. */
interface AdvancedRules extends Timing {
  keyFobSamples: number;
  confirmWithVehicle: boolean;
  lockWaits: boolean;
  /** false: the phone must be seen leaving first. */
  unlockWhenNear: boolean;
  keyFobUnlockNear: boolean;
}

export interface Draft extends AdvancedRules {
  advanced: boolean;
  phones: DraftPhone[];
  zoneIds: string[];
  /** Commands are only shown, never sent. */
  preview: boolean;
  unlock: boolean;
  lock: boolean;
  cloudFallback: boolean;
  keyFob: boolean;
  keyFobLock: boolean;
  phonePriority: boolean;
  lockWithKeyInside: boolean;
  d50f: boolean;
  d50fLock: boolean;
  di5Probe: boolean;
  awayFirst: boolean;
  poweredParked: boolean;
  poweredReturn: boolean;
  preheat: boolean;
  preheatCloud: boolean;
  unlockOutsideZones: boolean;
  lockOutsideZones: boolean;
  bluetoothOffInZones: boolean;
  audioOnPhone: boolean;
  notifyPush: boolean;
  notifyTelegram: boolean;
}

const BASIC: AdvancedRules = {
  window: '6',
  dwell: '2',
  nearWindow: '2',
  nearDwell: '1',
  cooldown: '10',
  relockGrace: '10',
  postLockQuiet: '10',
  keyFobWindow: '5',
  keyFobSamples: 1,
  confirmWithVehicle: true,
  lockWaits: false,
  unlockWhenNear: true,
  keyFobUnlockNear: true,
};
export const FAST_UNLOCK = {
  nearWindow: BASIC.nearWindow,
  nearDwell: BASIC.nearDwell,
};

const seconds = (ms: number | undefined, fallback: string) =>
  ms ? String(ms / 1000) : fallback;

/** An older car has no separate arrival times: a custom departure time then stands for both. */
const arrival = (
  c: ProximityConfig,
  own: number | undefined,
  both: number | undefined,
  bothDefault: string,
  fallback: string,
) =>
  finite(own)
    ? String(own / 1000)
    : c.advancedMode && finite(both) && String(both / 1000) !== bothDefault
    ? String(both / 1000)
    : fallback;

function advancedRules(c: ProximityConfig): AdvancedRules {
  const { keyFobLockSamples: samples } = c;
  return {
    window: seconds(c.windowMs, BASIC.window),
    dwell: seconds(c.dwellMs, BASIC.dwell),
    nearWindow: arrival(
      c,
      c.nearWindowMs,
      c.windowMs,
      BASIC.window,
      BASIC.nearWindow,
    ),
    nearDwell: arrival(
      c,
      c.nearDwellMs,
      c.dwellMs,
      BASIC.dwell,
      BASIC.nearDwell,
    ),
    cooldown: seconds(c.cooldownMs, BASIC.cooldown),
    relockGrace: seconds(c.relockGraceMs, BASIC.relockGrace),
    postLockQuiet: seconds(c.postLockQuietMs, BASIC.postLockQuiet),
    keyFobWindow: seconds(c.keyFobLockWindowMs, BASIC.keyFobWindow),
    keyFobSamples: samples === 2 || samples === 3 ? samples : 1,
    confirmWithVehicle: c.confirmWithVehicle !== false,
    lockWaits: c.lockWaitsForKeyAbsence === true,
    unlockWhenNear: c.unlockTrigger !== 'away_to_near',
    keyFobUnlockNear: c.keyFobUnlockTrigger !== 'away_to_near',
  };
}

export const sameAddress = (a?: string, b?: string) =>
  (a ?? '').toUpperCase() === (b ?? '').toUpperCase();

/** The approved phones; a single one in configs from before several were possible. */
export function phonesOf(c: ProximityConfig | undefined): PhoneProfile[] {
  if (!c) return [];
  const phones =
    c.phones ??
    (c.deviceAddress
      ? [
          {
            address: c.deviceAddress,
            name: c.deviceName,
            nearThreshold: c.nearThreshold,
            awayThreshold: c.awayThreshold,
          },
        ]
      : []);
  return phones
    .slice(0, MAX_PHONES)
    .map(p => ({ ...p, enabled: p.enabled !== false }));
}

const threshold = (v: number | null | undefined, fallback: number) =>
  String(finite(v) ? v : fallback);

export const draftPhone = (p: PhoneProfile): DraftPhone => ({
  address: p.address,
  name: p.name ?? '',
  enabled: p.enabled !== false,
  near: threshold(p.nearThreshold, NEAR),
  away: threshold(p.awayThreshold, AWAY),
});

/** Opening a car left on needs all three. Without one of them it goes off, and stays off when that comes back. */
const canReturnUnlock = (d: Draft) => d.poweredParked && d.unlock && d.lock;
export const withConsent = (d: Draft): Draft =>
  d.poweredReturn && !canReturnUnlock(d) ? { ...d, poweredReturn: false } : d;

export function draftOf(c: ProximityConfig): Draft {
  const fob = c.keyFobEnabled === true;
  const d50f = c.keyFobD50fExperiment === true;
  const draft: Draft = {
    ...advancedRules(c),
    advanced: !!c.advancedMode,
    phones: phonesOf(c).map(draftPhone),
    zoneIds: (c.proximitySafeZoneIds ?? []).slice(0, MAX_ZONES),
    preview: c.dryRun !== false,
    unlock: !!c.unlockEnabled,
    lock: !!c.lockEnabled,
    cloudFallback: c.cloudFallback !== false,
    keyFob: fob,
    keyFobLock: fob && c.keyFobLockEnabled === true,
    phonePriority: fob && c.phonePriority === true,
    lockWithKeyInside: fob && c.lockWithKeyInside === true,
    d50f,
    d50fLock: d50f && c.keyFobD50fLock === true,
    di5Probe: c.keyFobDi5Probe === true,
    awayFirst: c.sealion7RequireAwayBeforeDisconnect === true,
    poweredParked: c.sealion7PoweredParked === true,
    poweredReturn: c.poweredParkedReturnUnlock === true,
    preheat: c.preheatPhoneUnlock === true,
    preheatCloud: c.preheatCloudUnlock === true,
    unlockOutsideZones: c.restrictUnlockToOutsideSafeZones === true,
    lockOutsideZones: c.restrictLockToOutsideSafeZones === true,
    bluetoothOffInZones: c.parkedBluetoothSafeZoneEnabled === true,
    audioOnPhone: c.parkedPhoneAudioOff === true,
    notifyPush: !!c.notifyPush,
    notifyTelegram: !!c.notifyTelegram,
  };
  return withConsent(draft);
}

/** What Advanced mode held when it was switched off, or was saved. */
export type AdvancedKept = AdvancedRules & { phones: DraftPhone[] };

export const keptOf = (c: ProximityConfig): AdvancedKept => ({
  ...advancedRules(c),
  phones: phonesOf(c).map(draftPhone),
});

const pickAdvanced = (d: AdvancedRules) =>
  Object.fromEntries(
    (Object.keys(BASIC) as (keyof AdvancedRules)[]).map(k => [k, d[k]]),
  ) as unknown as AdvancedRules;

export const keep = (d: Draft): AdvancedKept => ({
  ...pickAdvanced(d),
  phones: d.phones,
});

const withThresholds = (phones: DraftPhone[], from: DraftPhone[]) =>
  phones.map(p => {
    const kept = from.find(k => sameAddress(k.address, p.address));
    return {
      ...p,
      near: kept?.near ?? String(NEAR),
      away: kept?.away ?? String(AWAY),
    };
  });

/** Basic shows the defaults, Advanced the owner's own values. */
export const switchMode = (
  d: Draft,
  advanced: boolean,
  kept: AdvancedKept,
): Draft => ({
  ...d,
  ...(advanced ? pickAdvanced(kept) : BASIC),
  advanced,
  phones: withThresholds(d.phones, advanced ? kept.phones : []),
});

// Not the cloud: the dashboard's Lock and Unlock use it.
const LOCKED_OFF = {
  unlock: false,
  lock: false,
  keyFobLock: false,
  phonePriority: false,
  lockWithKeyInside: false,
  unlockOutsideZones: false,
  lockOutsideZones: false,
  bluetoothOffInZones: false,
  notifyPush: false,
  notifyTelegram: false,
};

type Capability = keyof NonNullable<ProximityStatus['capabilities']>;
export const supports = (s: ProximityStatus | null, what: Capability) =>
  s?.capabilities?.[what] !== false;
export const actionsLocked = (s: ProximityStatus | null) =>
  s?.capabilities?.actionsLocked === true;
export const d50fOffered = (s: ProximityStatus | null) =>
  s?.capabilities?.keyFobD50fExperiment === true;
export const di5ProbeOffered = (s: ProximityStatus | null) =>
  s?.capabilities?.keyFobDi5Probe === true;
export const awayFirstOffered = (s: ProximityStatus | null) =>
  s?.capabilities?.sealion7WalkAwaySupported === true;
export const poweredParkedOffered = (s: ProximityStatus | null) =>
  s?.capabilities?.sealion7PoweredParkedSupported === true;
export const preheatOffered = (s: ProximityStatus | null) =>
  s?.capabilities?.preheatPhoneUnlock === true;

/** On a car that only detects, everything that acts is off whatever was saved. */
export const effective = (d: Draft, s: ProximityStatus | null): Draft =>
  actionsLocked(s) ? { ...d, ...LOCKED_OFF } : d;

export const zonesNeeded = (d: Draft) =>
  d.unlockOutsideZones || d.lockOutsideZones || d.bluetoothOffInZones;

/** Which controls can be used now. An unsupported or unusable one can still be switched off. */
export function controls(
  d: Draft,
  s: ProximityStatus | null,
  busy: boolean,
): Record<
  | 'any'
  | 'action'
  | 'unlockTrigger'
  | 'keyFob'
  | 'keyFobLock'
  | 'keyFobLockDetail'
  | 'phonePriority'
  | 'lockWithKeyInside'
  | 'keyFobUnlockNear'
  | 'd50fLock'
  | 'poweredReturn'
  | 'preheat'
  | 'preheatCloud'
  | 'lockOutsideZones'
  | 'unlockOutsideZones',
  boolean
> {
  const any = !busy;
  const action = any && !actionsLocked(s);
  const hasFob = supports(s, 'keyFob');
  const hasFobLock = hasFob && supports(s, 'keyFobLock');
  const fob = d.keyFob && hasFob;
  const fobLock = fob && hasFobLock && d.keyFobLock;
  return {
    any,
    action,
    unlockTrigger: action && d.unlock && d.advanced,
    keyFob: any && (hasFob || d.keyFob),
    keyFobLock: action && d.keyFob && (hasFobLock || d.keyFobLock),
    keyFobLockDetail: action && d.advanced && fobLock,
    phonePriority: action && (fobLock || d.phonePriority),
    lockWithKeyInside: action && (fob || d.lockWithKeyInside),
    keyFobUnlockNear: action && d.advanced && d.keyFob,
    d50fLock: any && d.d50f,
    poweredReturn: action && canReturnUnlock(d),
    preheat: any && d.unlock,
    preheatCloud:
      action &&
      (d.preheatCloud ||
        (d.unlock && d.preheat && d.cloudFallback && d.confirmWithVehicle)),
    lockOutsideZones: action && (d.lock || fobLock || d.lockOutsideZones),
    unlockOutsideZones: action && (d.unlock || d.unlockOutsideZones),
  };
}

/** A check that failed; message is ready to show. */
export class DraftError extends Error {
  constructor(message: string, readonly zones = false) {
    super(message);
  }
}
const fail = (key: string, vars?: Record<string, unknown>): never => {
  throw new DraftError(say(key, vars));
};

const within = (v: number, min: number, max: number) =>
  finite(v) && v >= min && v <= max;
/** An empty field must not pass as 0. */
const ms = (text: string) => (text.trim() ? Number(text) * 1000 : NaN);
const level = (text: string) => (text.trim() ? Number(text) : NaN);
const isLevel = (v: number) => Number.isInteger(v) && within(v, -127, 20);

/** What Save rules sends. Throws a DraftError. */
export function configOf(
  draft: Draft,
  s: ProximityStatus,
  kept: AdvancedKept,
  viewAddress: string,
): ProximityConfig {
  const d = effective(draft, s);
  // Basic mode sends the owner's own values back, so they are there again in Advanced mode.
  const a: AdvancedRules = d.advanced ? d : kept;
  const phones = d.advanced ? d.phones : withThresholds(d.phones, kept.phones);
  const view = phones.find(p => sameAddress(p.address, viewAddress));
  const typed = [
    a.window,
    a.dwell,
    a.nearWindow,
    a.nearDwell,
    a.cooldown,
    a.relockGrace,
    a.postLockQuiet,
    a.keyFobWindow,
    ...(view ? [view.near, view.away] : []),
  ];
  if (typed.some(v => !v.trim())) fail('error_enter_all_values');

  const enabled = !!s.config?.enabled;
  if (enabled && !d.keyFob && !phones.some(p => p.enabled))
    fail('error_needs_source');
  for (const p of phones) {
    const near = level(p.near);
    const away = level(p.away);
    if (!isLevel(near) || !isLevel(away) || near <= away)
      fail(p.name ? 'error_phone_thresholds' : 'error_phone_thresholds_each', {
        name: p.name,
      });
  }
  const timing = {
    windowMs: ms(a.window),
    dwellMs: ms(a.dwell),
    nearWindowMs: ms(a.nearWindow),
    nearDwellMs: ms(a.nearDwell),
    cooldownMs: ms(a.cooldown),
    relockGraceMs: ms(a.relockGrace),
    postLockQuietMs: ms(a.postLockQuiet),
    keyFobLockWindowMs: ms(a.keyFobWindow),
  };
  if (
    !within(timing.windowMs, 4000, 60000) ||
    !within(timing.dwellMs, 1000, 30000) ||
    !within(timing.nearWindowMs, 2000, 60000) ||
    !within(timing.nearDwellMs, 1000, 30000) ||
    !within(timing.cooldownMs, 5000, 300000)
  )
    fail('error_timing_range');
  if (
    !within(timing.relockGraceMs, 3000, 30000) ||
    !within(timing.postLockQuietMs, 3000, 30000)
  )
    fail('error_grace_range');
  if (
    !within(timing.keyFobLockWindowMs, 5000, 300000) ||
    timing.keyFobLockWindowMs % 5000 !== 0
  )
    fail('error_keyfob_window_range');
  if (zonesNeeded(d) && !d.zoneIds.length)
    throw new DraftError(say('safe_zones_choose_required'), true);
  if (d.zoneIds.length > MAX_ZONES) fail('safe_zones_max');

  const saved = s.savedConfig ?? s.config ?? {};
  const trigger = (near: boolean) => (near ? 'near' : 'away_to_near');
  return {
    enabled,
    deviceAddress: view?.address ?? '',
    deviceName: view?.name ?? '',
    nearThreshold: view ? level(view.near) : NEAR,
    awayThreshold: view ? level(view.away) : AWAY,
    ...timing,
    staleMs:
      (d.advanced ? s.config : s.savedConfig ?? s.config)?.staleMs || 5000,
    confirmWithVehicle: a.confirmWithVehicle,
    keyFobLockSamples: a.keyFobSamples,
    lockWaitsForKeyAbsence: a.lockWaits,
    keyFobUnlockTrigger: trigger(a.keyFobUnlockNear),
    unlockTrigger: trigger(a.unlockWhenNear),
    dryRun: d.preview,
    unlockEnabled: d.unlock,
    lockEnabled: d.lock,
    keyFobEnabled: d.keyFob,
    keyFobLockEnabled: d.keyFob && d.keyFobLock,
    phonePriority: d.keyFob && d.keyFobLock && d.phonePriority,
    lockWithKeyInside: d.keyFob && d.lockWithKeyInside,
    restrictLockToOutsideSafeZones: d.lockOutsideZones,
    restrictUnlockToOutsideSafeZones: d.unlockOutsideZones,
    parkedBluetoothSafeZoneEnabled: d.bluetoothOffInZones,
    parkedPhoneAudioOff: d.audioOnPhone,
    proximitySafeZoneIds: d.zoneIds,
    notifyPush: d.notifyPush,
    notifyTelegram: d.notifyTelegram,
    advancedMode: d.advanced,
    cloudFallback: d.cloudFallback,
    // Only a car that offers one of these is told about it.
    ...(di5ProbeOffered(s) && { keyFobDi5Probe: d.di5Probe }),
    ...(awayFirstOffered(s) && {
      sealion7RequireAwayBeforeDisconnect: d.awayFirst,
    }),
    // The two that open the car by themselves are the owner's consent: only a change of theirs is sent.
    ...(poweredParkedOffered(s) && {
      sealion7PoweredParked: d.poweredParked,
      ...(!actionsLocked(s) &&
        d.poweredReturn !== (saved.poweredParkedReturnUnlock === true) && {
          poweredParkedReturnUnlock: d.poweredReturn,
        }),
    }),
    ...(preheatOffered(s) && {
      preheatPhoneUnlock: d.preheat,
      ...(!actionsLocked(s) &&
        d.preheatCloud !== (saved.preheatCloudUnlock === true) && {
          preheatCloudUnlock: d.preheatCloud,
        }),
    }),
    ...(d50fOffered(s) && {
      keyFobD50fExperiment: d.d50f,
      keyFobD50fLock: d.d50f && d.d50fLock,
    }),
    phones: phones.map(p => ({
      address: p.address,
      name: p.name,
      enabled: p.enabled,
      nearThreshold: level(p.near),
      awayThreshold: level(p.away),
    })),
  };
}
