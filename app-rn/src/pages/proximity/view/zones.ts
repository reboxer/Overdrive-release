// Shared: safe locations in words.
import type { ProximityStatus } from '@api/endpoints/remoteAccess';
import { finite } from '@lib/values';
import { say } from '../proximityDraft';
import type { Live } from './common';

export function zoneView({ status, receivedAt, failures, now }: Live): {
  state: 'off' | 'inside' | 'outside' | 'unknown';
  title: string;
  detail: string;
} {
  const c = status.config ?? {};
  const g = status.safeZones ?? {};
  const lock =
    c.restrictLockToOutsideSafeZones === true &&
    (c.lockEnabled === true ||
      (c.keyFobEnabled === true && c.keyFobLockEnabled === true));
  const unlock =
    c.restrictUnlockToOutsideSafeZones === true && c.unlockEnabled === true;
  const radio =
    c.lockEnabled === true &&
    c.parkedBluetoothSafeZoneEnabled === true &&
    c.keepBluetoothOn === true;
  const off = (key: string) => ({
    state: 'off' as const,
    title: say(key),
    detail: say(`${key}_detail`),
  });
  if (!c.enabled) return off('safe_zones_master_off');
  if (!lock && !unlock && !radio) return off('safe_zones_off');

  const actions = say(
    lock && unlock
      ? 'safe_zones_actions_both'
      : lock
      ? 'safe_zones_action_lock'
      : 'safe_zones_action_unlock',
  );
  const restricted = lock || unlock;
  const extra = Math.max(0, now - receivedAt);
  const parked = g.position === 'parked';
  const { fixAgeMs: age, maxFixAgeMs: maxAge } = g;
  const { accuracyMeters: accuracy, maxAccuracyMeters: maxAccuracy } = g;
  const fresh =
    g.enabled === true &&
    finite(age) &&
    age >= 0 &&
    finite(maxAge) &&
    maxAge > 0 &&
    finite(accuracy) &&
    accuracy > 0 &&
    finite(maxAccuracy) &&
    accuracy <= maxAccuracy &&
    (parked || age + extra <= maxAge) &&
    extra <= 5000 &&
    failures === 0;
  const allowed = (x?: { restricted?: boolean; allowed?: boolean }) =>
    x?.restricted === true && x.allowed === true;
  const suffix = parked ? ` ${say('safe_zones_parked_suffix')}` : '';
  const join = (...parts: (string | false)[]) =>
    parts.filter(Boolean).join(' ');

  if (fresh && g.state === 'INSIDE') {
    const paused = `${actions} ${say('safe_zones_paused_suffix')}`;
    return {
      state: 'inside',
      title: say('safe_zones_inside'),
      detail:
        (radio
          ? join(restricted && paused, say(radioInZone(status)))
          : paused) + suffix,
    };
  }
  if (
    fresh &&
    g.state === 'OUTSIDE' &&
    (!lock || allowed(g.lock)) &&
    (!unlock || allowed(g.unlock))
  )
    return {
      state: 'outside',
      title: say('safe_zones_outside'),
      detail:
        join(
          (restricted || !radio) && say('safe_zones_outside_detail'),
          radio && say('safe_zones_bluetooth_outside_detail'),
        ) + suffix,
    };
  const waiting = `${actions} ${say('safe_zones_unknown_suffix')}`;
  return {
    state: 'unknown',
    title: say('safe_zones_unknown'),
    detail: g.selectedZones?.some(z => z.missing)
      ? say('safe_zones_missing_detail')
      : radio
      ? join(restricted && waiting, say('safe_zones_bluetooth_unknown_detail'))
      : waiting,
  };
}

/** What happens to parked Bluetooth while the car stands in a chosen location. */
function radioInZone({ parkedBluetooth: p, runtime }: ProximityStatus): string {
  const b = runtime?.bluetoothRuntime;
  if (p?.safeZoneDisableRequested === true) {
    if (b?.safeZoneDisabled === true && b.state === 10)
      return p.departureOnly === true
        ? 'safe_zones_bluetooth_disabled_walk_away_detail'
        : 'safe_zones_bluetooth_disabled_detail';
    if (b?.bluetoothEnabled === true && b.radioOwned !== true)
      return 'safe_zones_bluetooth_owner_detail';
  } else if (b?.safeZoneDisabled === true)
    return 'safe_zones_bluetooth_restore_detail';
  return p?.walkAwayLockConfirmed !== true
    ? 'safe_zones_bluetooth_waiting_lock_detail'
    : 'safe_zones_bluetooth_waiting_detail';
}
