// Shared: each phone's signal in words.
import type { PhoneSignal, ProximityStatus } from '@api/endpoints/remoteAccess';
import { finite } from '@lib/values';
import {
  phonesOf,
  poweredParkedOffered,
  sameAddress,
  say,
  supports,
  type Draft,
} from '../proximityDraft';
import { type Live, secs, signalText } from './common';

export function signalFor(
  status: ProximityStatus,
  address: string,
): PhoneSignal {
  const is = (s?: PhoneSignal) =>
    !!s?.deviceAddress && sameAddress(s.deviceAddress, address);
  return (
    status.signals?.find(is) ??
    (is(status.signal) ? status.signal : undefined) ?? {
      deviceAddress: address,
      reason: address ? 'save_phone_first' : 'no_device',
      state: 'UNKNOWN',
      connected: false,
    }
  );
}

/** How far a reading can be trusted. */
export function signalProof(
  s: PhoneSignal,
  status: ProximityStatus,
  receivedAt: number,
  now: number,
) {
  const age =
    finite(s.ageMs) && s.ageMs >= 0
      ? s.ageMs + Math.max(0, now - receivedAt)
      : null;
  const fresh = age !== null && age <= (status.config?.staleMs || 5000);
  // A field an older car leaves out doesn't count against the reading; an explicit no does.
  const connectionKnown =
    'connectionKnown' in s
      ? s.connectionKnown === true
      : typeof s.connected === 'boolean';
  const usable =
    fresh &&
    connectionKnown &&
    (!('radioOn' in s) || s.radioOn === true) &&
    (!('radioReadKnown' in s) || s.radioReadKnown === true);
  const kind = s.evidenceKind ?? 'rssi';
  return {
    age,
    fresh,
    usable,
    rssi:
      usable &&
      s.connected === true &&
      kind === 'rssi' &&
      finite(s.rawRssi) &&
      finite(s.filteredRssi),
    confirmedAway:
      usable &&
      s.connectionKnown === true &&
      s.radioOn === true &&
      s.connected === false &&
      kind === 'confirmed_disconnection' &&
      s.rawRssi == null &&
      s.filteredRssi == null &&
      s.state?.toUpperCase() === 'AWAY',
    leaving:
      usable &&
      s.connected === false &&
      s.reason === 'confirming_disconnection',
  };
}

export const anyPhone = (
  status: ProximityStatus,
  phones: { enabled?: boolean }[],
) =>
  status.config?.keepBluetoothOn === true &&
  supports(status, 'bluetooth') &&
  phones.some(p => p.enabled);

export const savedPhonesActive = (status: ProximityStatus) =>
  anyPhone(status, phonesOf(status.config));

/** Phones are judged while the car is off, and on some cars left on in Park or heating up for a trip. */
export const pausedByCar = ({ status, receivedAt, now }: Live) =>
  !!status.config?.enabled &&
  status.vehicleOn === true &&
  !(status.config.sealion7PoweredParked && poweredParkedOffered(status)) &&
  status.preheatUnlockActive !== true &&
  savedPhonesActive(status) &&
  now - receivedAt <= (status.config.staleMs || 5000);

export const stateWord = (v?: string) =>
  say(
    v?.toUpperCase() === 'NEAR'
      ? 'state_near'
      : v?.toUpperCase() === 'AWAY'
      ? 'state_away'
      : 'state_unknown_lower',
  );

/** Reasons whose text has another key than reason_<code>. */
const REASON: Record<string, string> = {
  confirmed_disconnection: 'phone_disconnection_confirmed_detail',
  confirming_disconnection: 'phone_disconnection_pending',
  connection_proof_unavailable: 'phone_connection_unconfirmed_detail',
  disconnected_without_recent_away_signal: 'phone_disconnection_without_away',
  disconnected_without_connection_history:
    'phone_disconnection_waiting_history',
  missing_signal: 'phone_connected_waiting_signal',
};

export const reasonText = (reason?: string) =>
  !reason
    ? say('reason_waiting_fresh_reading')
    : REASON[reason]
    ? say(REASON[reason])
    : say(`reason_${reason}`, { defaultValue: reason.replace(/_/g, ' ') });

export function leavingProgress(s: PhoneSignal, d: Draft): string {
  if (!d.advanced) return '';
  const n = Math.max(0, s.disconnectionSampleCount || 0);
  const vars = { s: secs(Math.max(0, s.disconnectedForMs || 0)), n };
  return ` · ${say(
    n === 1
      ? 'phone_disconnection_progress_one'
      : 'phone_disconnection_progress',
    vars,
  )}`;
}

/** The line under a phone's name in the list. */
export function phoneLine(
  live: Live,
  phone: { address: string; enabled: boolean },
): string {
  const { status, draft } = live;
  const s = signalFor(status, phone.address);
  const p = signalProof(s, status, live.receivedAt, live.now);
  if (!phone.enabled) return say('state_disabled');
  if (!status.config?.enabled) return say('keyfob_monitoring_off');
  if (s.reason === 'save_phone_first') return say('phone_save_to_start');
  if (pausedByCar(live)) return say('phone_vehicle_on');
  if (!p.fresh)
    return say(
      status.runtime?.active &&
        s.reason === 'disconnected_without_connection_history'
        ? 'phone_awaiting_connection'
        : 'phone_reading_expired',
    );
  if (p.confirmedAway) return say('phone_disconnection_away');
  if (p.leaving) return say('phone_disconnection_pending');
  if (!p.usable) return say('phone_connection_unconfirmed');
  if (!s.connected) return say('phone_awaiting_connection');
  if (!p.rssi) return say('phone_reading_unavailable');
  return (
    stateWord(s.state) +
    (draft.advanced ? ` · ${signalText(s.filteredRssi)} RSSI` : '')
  );
}

/** When its wake-up signal was last heard, for a phone the car looks for that way. */
export function beaconLine(
  { status }: Live,
  phone: { address: string; enabled: boolean },
): string {
  const beacon = signalFor(status, phone.address).reconnect;
  if (!phone.enabled || !status.runtime?.active || !beacon?.beaconRegistered)
    return '';
  return finite(beacon.beaconAgeMs)
    ? say('beacon_seen', { seconds: secs(beacon.beaconAgeMs) })
    : say('beacon_registered');
}

/** Phones drawn around the car: saved, on, and surely near. The place is the phone's own, so it stays put. */
export function nearbyPhones(live: Live): { slot: number; name: string }[] {
  const { status, draft } = live;
  if (!status.config?.enabled || !savedPhonesActive(status)) return [];
  const saved = phonesOf(status.config);
  return draft.phones.flatMap((phone, slot) => {
    const approved = saved.find(p => sameAddress(p.address, phone.address));
    const s = signalFor(status, phone.address);
    if (
      !phone.enabled ||
      !approved?.enabled ||
      !signalProof(s, status, live.receivedAt, live.now).rssi ||
      s.state?.toUpperCase() !== 'NEAR' ||
      !finite(s.timestampMs) ||
      (s.sampleCount || 0) < 3
    )
      return [];
    const name =
      phone.name || s.deviceName || say('phone_number', { n: slot + 1 });
    return [{ slot, name: name.replace(/\s+/g, ' ').trim() }];
  });
}
