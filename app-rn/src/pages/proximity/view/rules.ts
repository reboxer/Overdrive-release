// Shared: the rules as set, in words.
import {
  actionsLocked,
  awayFirstOffered,
  d50fOffered,
  di5ProbeOffered,
  poweredParkedOffered,
  preheatOffered,
  say,
  supports,
} from '../proximityDraft';
import type { Live } from './common';
import { anyPhone } from './phones';

/** What a car that can lock while left on in Park still lacks for it; '' for nothing. */
function poweredMissing({ status }: Live): string {
  const access = status.capabilities?.poweredCabinAccess;
  if (!status.config?.sealion7PoweredParked || access === 'available')
    return '';
  return say(
    access === 'seat_permission'
      ? 'powered_seat_permission'
      : access === 'door_permission'
      ? 'powered_door_permission'
      : 'powered_parked_unavailable',
  );
}

/** The texts beside the rules, for what is chosen on screen. */
export function ruleTexts(live: Live) {
  const { status, draft: d } = live;
  const fob = d.keyFob && supports(status, 'keyFob');
  const fobLock = fob && supports(status, 'keyFobLock') && d.keyFobLock;
  const phones = anyPhone(status, d.phones);
  const fobHint = say(
    !d.advanced || d.keyFobUnlockNear
      ? 'keyfob_near_hint'
      : 'keyfob_return_hint',
  );
  const near = d.unlockWhenNear;

  // Only Advanced mode can make phones wait for the key search.
  const waits = d.advanced && d.lockWaits;
  const lockDetail = fobLock
    ? say(
        phones
          ? waits
            ? 'lock_keyfob_priority_phone_detail'
            : 'lock_keyfob_priority_phone_nowait_detail'
          : 'lock_keyfob_priority_detail',
      )
    : phones
    ? say(
        awayFirstOffered(status) && d.awayFirst
          ? 'sealion7_walk_away_lock_detail'
          : 'lock_active_phone_disconnection_detail',
      ) + (fob ? ` ${say('lock_keyfob_near_veto_detail')}` : '')
    : say('lock_no_active_sources');

  let summary: string;
  if (d.preview) summary = say('preview_note');
  else if (!d.unlock && !d.lock) summary = say('no_actions');
  else {
    const parts: string[] = [];
    if (d.unlock && fob && !phones)
      parts.push(fobHint, say('power_closures_checked'));
    else if (d.unlock) {
      parts.push(say(near ? 'unlock_near_note' : 'unlock_return_note'));
      if (fob) parts.push(fobHint);
    }
    if (d.lock) parts.push(lockDetail);
    summary = parts.join(' ');
  }
  return {
    unlock:
      fob && !phones
        ? fobHint
        : say(near ? 'unlock_near_detail' : 'unlock_return_detail') +
          (fob ? ` ${say('keyfob_unlock_detail')}` : ''),
    trigger:
      fob && !phones
        ? fobHint
        : `${fob ? `${say('phone_trigger_prefix')} ` : ''}${say(
            near
              ? 'unlock_trigger_near_hint'
              : 'unlock_trigger_away_to_near_hint',
          )}${fob ? ` ${fobHint}` : ''}`,
    lock: lockDetail,
    keyFobLock:
      !supports(status, 'keyFob') || !supports(status, 'keyFobLock')
        ? say('keyfob_lock_unsupported')
        : !d.keyFob
        ? say('keyfob_lock_requires_detection')
        : `${say('keyfob_lock_absence_priority_desc')} ${say(
            'keyfob_lock_priority_window',
            { n: (d.advanced && d.keyFobWindow) || '5' },
          )}`,
    summary,
    d50f: d50fOffered(status),
    di5Probe: di5ProbeOffered(status),
    awayFirst: awayFirstOffered(status),
    poweredParked: poweredParkedOffered(status),
    poweredMissing: poweredMissing(live),
    preheat: preheatOffered(status),
    /** Not on a car that only detects. */
    consents: !actionsLocked(status),
  };
}
