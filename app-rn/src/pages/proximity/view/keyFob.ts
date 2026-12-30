// Shared: the key fob in words.
import type { KeyPresence } from '@api/endpoints/remoteAccess';
import { finite } from '@lib/values';
import { say, supports } from '../proximityDraft';
import { type Live, secs } from './common';

type FobStyle =
  | 'unavailable'
  | 'disabled'
  | 'waiting'
  | 'detected'
  | 'listening';

export function ageText(age: number | null): string {
  if (age === null) return '—';
  if (age < 1000) return say('age_now');
  if (age < 60000) return say('age_seconds', { n: Math.floor(age / 1000) });
  if (age < 3600000) return say('age_minutes', { n: Math.floor(age / 60000) });
  return say('age_hours', { n: Math.floor(age / 3600000) });
}

const FOB_DEAD = [
  'receiver_unavailable',
  'table_unavailable',
  'registration_failed',
  'cleanup_failed',
  'unsupported_platform',
  'unavailable',
];

const FOB_STOPPED = ['stopped', 'revoked', 'disabled'];

export function keyFobView({ status, receivedAt, draft, now }: Live) {
  const { config } = status;
  const fob = status.keyFob ?? {};
  const age =
    finite(fob.lastValidEventAgeMs) && fob.lastValidEventAgeMs >= 0
      ? fob.lastValidEventAgeMs + Math.max(0, now - receivedAt)
      : null;
  const configured = config?.keyFobEnabled === true;
  const active =
    supports(status, 'keyFob') &&
    !!config?.enabled &&
    configured &&
    fob.active === true &&
    fob.registered === true &&
    fob.tableRegistered === true;
  const fresh = active && fob.fresh === true && age !== null && age <= 5000;
  const value = (fob.state ?? 'UNKNOWN').toUpperCase();
  const view = (label: string, detail: string, style: FobStyle) => ({
    fob,
    age,
    active,
    near: fresh && value === 'NEAR',
    label: say(label),
    detail:
      detail +
      (supports(status, 'keyFob') &&
      !supports(status, 'keyFobLock') &&
      draft.keyFob
        ? ` ${say('keyfob_departure_unsupported')}`
        : ''),
    style,
  });

  if (!supports(status, 'keyFob'))
    return view('keyfob_unavailable', say('keyfob_unsupported'), 'unavailable');
  if (!draft.keyFob)
    return view('keyfob_disabled', say('keyfob_disabled_detail'), 'disabled');
  if (!configured)
    return view(
      'keyfob_save_first',
      say('keyfob_save_first_detail'),
      'waiting',
    );
  if (!config?.enabled)
    return view('keyfob_monitoring_off', say('keyfob_master_off'), 'disabled');
  if (!active) {
    const reason = fob.reason || fob.sourceStatus || '';
    const locking = config.keyFobLockEnabled === true;
    const detail =
      reason === 'vehicle_not_locked' && locking
        ? say('keyfob_lock_state_waiting')
        : say(`keyfob_reason_${reason}`, {
            defaultValue: say('keyfob_waiting_source'),
          });
    if (reason === 'vehicle_on_only')
      return view('keyfob_paused', detail, 'waiting');
    if (reason === 'vehicle_not_off')
      return view('keyfob_waiting_power', detail, 'waiting');
    if (reason === 'vehicle_not_locked' && !locking)
      return view('keyfob_waiting_lock', detail, 'waiting');
    if (reason === 'collector_stale')
      return view('keyfob_stale', detail, 'unavailable');
    if (FOB_STOPPED.includes(reason))
      return view('keyfob_stopped', detail, 'waiting');
    if (FOB_DEAD.includes(reason))
      return view('keyfob_unavailable', detail, 'unavailable');
    return view('keyfob_waiting', detail, 'waiting');
  }
  if (fresh && value === 'NEAR')
    return view(
      'keyfob_detected',
      `${say('keyfob_fresh_detection')} · ${ageText(age)}`,
      'detected',
    );
  if (fresh && value === 'AWAY')
    return view(
      'keyfob_away_event',
      `${say('keyfob_fresh_away')} · ${ageText(age)}`,
      'listening',
    );
  const last = fob.lastKnownState;
  if (age !== null && (last === 'NEAR' || last === 'AWAY'))
    return view(
      last === 'NEAR' ? 'keyfob_last_detected' : 'keyfob_last_away',
      `${ageText(age)} · ${say('keyfob_listening_next')}`,
      'listening',
    );
  return view('keyfob_listening', say('keyfob_waiting_event'), 'listening');
}

/** Whether the key left, and what the search inside the car last found. */
export function keyPresenceView({ status, receivedAt, now }: Live): {
  departure: string;
  search: string;
} {
  const both = (key: string) => ({ departure: say(key), search: say(key) });
  const { config } = status;
  if (!supports(status, 'keyFob') || !supports(status, 'keyFobLock'))
    return both('unsupported_on_car');
  if (config?.keyFobLockEnabled !== true) return both('keyfob_lock_save_first');
  if (!config.enabled) return both('keyfob_monitoring_off');

  const p: KeyPresence = status.keyFob?.presence ?? {};
  const extra = Math.max(0, now - receivedAt);
  const recent = (v?: number) => finite(v) && v >= 0 && v + extra <= 5000;
  if (
    p.active === false &&
    p.reason === 'presence_search_paused_locked' &&
    extra <= 5000 &&
    recent(p.heartbeatAgeMs) &&
    recent(p.scopeAgeMs)
  )
    return both('keyfob_presence_paused_locked');
  const fresh =
    p.active === true &&
    p.fresh === true &&
    extra <= 5000 &&
    finite(p.lastObservationAgeMs) &&
    p.lastObservationAgeMs >= 0 &&
    p.lastObservationAgeMs + extra <= 20000 &&
    (!finite(p.heartbeatAgeMs) || p.heartbeatAgeMs + extra <= 5000) &&
    (!finite(p.scopeAgeMs) || p.scopeAgeMs + extra <= 5000);

  const absent = p.state === 'ABSENT';
  let search: string;
  if (!fresh)
    search = say(
      p.active === false && p.reason === 'presence_vehicle_on'
        ? 'phone_vehicle_on_title'
        : 'keyfob_presence_unavailable',
    );
  else if (p.reason === 'fresh_key_approach')
    search = say('keyfob_presence_nearby_paused');
  else if (p.state === 'PRESENT')
    search = say('keyfob_presence_present_paused');
  else if (absent && p.departureKnown === true)
    search = say('keyfob_departure_confirmed');
  else if (absent && p.armed === true)
    search = `${say('keyfob_presence_absent')} · ${
      finite(p.sampleCount) && finite(p.requiredSamples)
        ? `${p.sampleCount}/${p.requiredSamples}`
        : `${secs(p.absentForMs)}/${say('seconds_short', {
            n: secs(p.windowMs || 5000),
          })}`
    }`;
  else if (absent)
    search = say(
      p.reason === 'presence_vehicle_on'
        ? 'keyfob_presence_absent_power_on'
        : 'keyfob_presence_absence_pending',
    );
  else search = say('keyfob_presence_unavailable');
  return {
    departure: say(
      fresh && p.departureKnown === true
        ? 'keyfob_departure_confirmed'
        : 'keyfob_departure_waiting',
    ),
    search,
  };
}
