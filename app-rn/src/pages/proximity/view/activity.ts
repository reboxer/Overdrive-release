// Shared: what happened, in words.
import {
  type ProximityEvent,
  type ProximityStatus,
  serverText,
} from '@api/endpoints/remoteAccess';
import { say } from '../proximityDraft';

const plain = (code: string) => code.replace(/_/g, ' ');

export function eventView(e: ProximityEvent) {
  const isLock = e.action === 'lock' || e.action === 'lock_car';
  const isUnlock = e.action === 'unlock' || e.action === 'unlock_car';
  const kind = (e.result || e.type || '').toLowerCase();
  return {
    title:
      serverText(e, 'message') ||
      (e.type
        ? say(`event_${e.type}`, { defaultValue: plain(e.type) })
        : say('event_activity')),
    detail: [
      e.action &&
        (isLock
          ? say('action_lock')
          : isUnlock
          ? say('action_unlock')
          : plain(e.action)),
      e.result && say(`result_${e.result}`, { defaultValue: plain(e.result) }),
    ]
      .filter(Boolean)
      .join(' · '),
    tone:
      kind === 'confirmed'
        ? 'good'
        : kind === 'blocked' || kind === 'failed'
        ? 'warn'
        : ['arrival', 'departure', 'dry_run'].includes(kind)
        ? 'seen'
        : 'none',
  };
}

export function lastLockText(a: ProximityStatus['lastAction']): string {
  if (!a?.status) return say('state_unknown');
  const lock = a.action === 'lock' || a.action === 'lock_car';
  return say(`${lock ? 'lock' : 'unlock'}_status_${a.status}`, {
    action: say(lock ? 'action_lock' : 'action_unlock'),
    defaultValue: say('state_unknown'),
  });
}
