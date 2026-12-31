// Shared: what the car's saved Proximity settings come to: which phones and key open it, and what they do.
import type {
  PhoneProfile,
  ProximityStatus,
} from '@api/endpoints/remoteAccess';
import {
  actionsLocked,
  awayFirstOffered,
  phonesOf,
  poweredParkedOffered,
  preheatOffered,
  sameAddress,
  say,
  supports,
} from '../proximityDraft';
import type { ProximityState } from '../proximityStore';
import { radioView } from '../view/radio';

export const savedPhones = (status: ProximityStatus) =>
  phonesOf(status.savedConfig);

/** Two phones with one name get the end of their address. */
export function phoneLabel(phone: PhoneProfile, list: PhoneProfile[]) {
  const name = phone.name || say('approved_phone');
  const twin = list.some(
    p =>
      !sameAddress(p.address, phone.address) &&
      (p.name || '') === (phone.name || ''),
  );
  return twin ? `${name} (${phone.address.slice(-5).replace(':', '')})` : name;
}

export type Facts = ReturnType<typeof factsOf>;

export function factsOf(
  status: ProximityStatus,
  devices: ProximityState['devices'],
  receivedAt: number,
  unreachable: boolean,
) {
  const c = status.config ?? {};
  const on = c.enabled === true;
  const hasPhones = supports(status, 'bluetooth');
  const hasFob = supports(status, 'keyFob');
  const phones = hasPhones ? savedPhones(status).filter(p => p.enabled) : [];
  const phone = phones.length > 0;
  const key = hasFob && c.keyFobEnabled === true;
  const keyCanLock =
    hasFob &&
    supports(status, 'keyFobLock') &&
    (status.capabilities?.keyFobD50fExperiment !== true ||
      c.keyFobD50fLock === true);
  const keyLocks = key && keyCanLock && c.keyFobLockEnabled === true;
  // With only the key, the Lock switch stands for both of its settings.
  const keyOnly = key && !phone;
  const unlock = c.unlockEnabled === true;
  const lock = c.lockEnabled === true && (!keyOnly || keyLocks);
  const paired = devices?.length ? devices : null;
  return {
    on,
    phones,
    phone,
    key,
    /** Really locks and unlocks, instead of only showing it. */
    live: on && c.dryRun === false,
    keyCanLock,
    keyLocks,
    keyOnly,
    unlock,
    lock,
    source: phone || key,
    acts: unlock || lock,
    unavailable: actionsLocked(status) || (!hasPhones && !hasFob),
    radioOff:
      phone &&
      !status.runtime?.bluetoothRuntime?.safeZoneDisabled &&
      radioView(
        status.bluetooth,
        Math.max(0, Date.now() - receivedAt),
        unreachable,
      ).state === 'off',
    // The car clears this only while Proximity is on.
    keyInside: on && status.keyFob?.keyInsideLocked === true,
    /** A phone the car is no longer paired with. */
    lost:
      paired &&
      phones.find(p => !paired.some(d => sameAddress(d.address, p.address))),
  };
}

/** A phone that dies or loses Bluetooth counts as gone, unless this car asks for an Away signal first. */
export const lostPhoneLocks = (status: ProximityStatus) =>
  !(
    awayFirstOffered(status) &&
    status.config?.sealion7RequireAwayBeforeDisconnect === true
  );

const KEY_DEAD = [
  'receiver_unavailable',
  'table_unavailable',
  'registration_failed',
  'cleanup_failed',
  'unsupported_platform',
  'unavailable',
  'collector_stale',
  'disabled',
  'waiting_for_vehicle',
];

export const keyDetectorFailed = ({ keyFob: fob = {} }: ProximityStatus) =>
  fob.active !== true &&
  KEY_DEAD.includes(fob.reason || fob.sourceStatus || '');

/** Neither the phones nor the key are being listened for. */
export const isBroken = (status: ProximityStatus, phone: boolean) =>
  phone ? !status.runtime?.collectorFresh : keyDetectorFailed(status);

export function lockNote(status: ProximityStatus, f: Facts): string {
  const c = status.config ?? {};
  const loses = !f.keyOnly && lostPhoneLocks(status);
  const byKey = f.keyLocks && c.phonePriority !== true;
  const parts: string[] = [];
  if (f.phones.length > 1)
    parts.push(
      say(`simple_lock_desc_${byKey ? 'key_' : ''}${loses ? 'many' : 'all'}`),
    );
  else if (loses) parts.push(say('simple_lock_desc'));
  if (f.key && !f.keyOnly && c.lockWithKeyInside === true)
    parts.push(say('simple_lock_key_inside'));
  return parts.join(' ');
}

/** Settings Simple has no control for that still act, by the mark of their row. */
export function changedOf(status: ProximityStatus, f: Facts): string[] {
  const c = status.config ?? {};
  const caps = status.capabilities ?? {};
  const list: [string, boolean | undefined][] = [
    ['advanced', c.advancedMode],
    ['cloudFallback', c.cloudFallback === false],
    ['keyFobLock', f.phone && f.keyLocks],
    ['phonePriority', f.key && c.phonePriority],
    ['lockWithKeyInside', f.key && c.lockWithKeyInside],
    [
      'awayFirst',
      awayFirstOffered(status) && c.sealion7RequireAwayBeforeDisconnect,
    ],
    ['poweredParked', poweredParkedOffered(status) && c.sealion7PoweredParked],
    [
      'poweredReturn',
      poweredParkedOffered(status) && c.poweredParkedReturnUnlock,
    ],
    ['preheat', preheatOffered(status) && c.preheatPhoneUnlock],
    ['preheatCloud', preheatOffered(status) && c.preheatCloudUnlock],
    ['lockOutsideZones', c.restrictLockToOutsideSafeZones],
    ['unlockOutsideZones', c.restrictUnlockToOutsideSafeZones],
    ['bluetoothOffInZones', c.parkedBluetoothSafeZoneEnabled],
    ['audioOnPhone', c.parkedPhoneAudioOff],
    ['d50f', caps.keyFobD50fExperiment && c.keyFobD50fExperiment],
    ['di5Probe', caps.keyFobDi5Probe && c.keyFobDi5Probe],
    ['notifyPush', c.notifyPush],
    ['notifyTelegram', c.notifyTelegram],
  ];
  return list.filter(([, on]) => on === true).map(([mark]) => mark);
}
