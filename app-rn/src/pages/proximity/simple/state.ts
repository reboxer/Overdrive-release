// Shared: the one line that says what automatic unlock and lock is doing, and what stops it with the button that
// fixes it. The first thing that applies is said.
import { Platform } from 'react-native';
import { serverText, type ProximityStatus } from '@api/endpoints/remoteAccess';
import { timeOfDay } from '@i18n/dateText';
import { finite } from '@lib/values';
import { say, supports } from '../proximityDraft';
import { failureText } from '../proximityStore';
import {
  isBroken,
  keyDetectorFailed,
  phoneLabel,
  savedPhones,
  type Facts,
} from './facts';

/** What its button does. */
export type Fix =
  | 'refresh'
  | 'turnOn'
  | 'keepBluetooth'
  | 'keepAwake'
  | 'start';

interface View {
  line: string;
  text?: string;
  button?: string;
  fix?: Fix;
  fault?: boolean;
}

/** The car app needs a few seconds after a change or a restart. */
const SETTLE_MS = 8000;

const s = (key: string, vars?: Record<string, unknown>) =>
  say(`simple_${key}`, vars);

/** Blocked commands that leave the car open; the other reasons are routine. */
const LEFT_OPEN = [
  'close_all_doors',
  'doors_unavailable',
  'lock_state_unknown',
  'lock_state_expired_before_command',
  'phones_must_confirm_away',
];
/** The driver opened the car first: nothing to check. */
const BY_DRIVER = ['unlocked_by_key_button', 'unlocked_by_door_handle'];

/** Today's last command, unless the settings changed since: an older result says nothing about them. */
function lastCommand({ lastAction: a, events = [] }: ProximityStatus) {
  const at = a?.timestampMs;
  if (!a?.status || !finite(at)) return null;
  if (new Date(at).toDateString() !== new Date().toDateString()) return null;
  const changed = events.some(
    e => e.type === 'settings' && (e.timestampMs ?? 0) >= at,
  );
  return changed ? null : { ...a, at };
}

function commandProblem(status: ProximityStatus, f: Facts): View | null {
  const a = lastCommand(status);
  if (!a) return null;
  const lock = a.action === 'lock';
  if (!(lock ? f.lock : f.unlock)) return null;
  const time = { time: timeOfDay(a.at) };
  const key = a.reasonKey ?? '';
  if (
    a.status === 'failed' ||
    (a.status === 'blocked' && LEFT_OPEN.includes(key))
  ) {
    const why = serverText(a, 'reason').replace(/[.\s]+$/, '');
    return {
      line: s(lock ? 'not_locked' : 'not_unlocked', time),
      text: `${why && `${why}. `}${s('check_car')}`,
      fault: true,
    };
  }
  if (BY_DRIVER.includes(key)) return null;
  if (['unconfirmed', 'cloud_acknowledged', 'sent'].includes(a.status ?? ''))
    return {
      line: s(lock ? 'lock_unconfirmed' : 'unlock_unconfirmed', time),
      text: s('check_car'),
      fault: true,
    };
  return null;
}

const fault = (key: string, more?: Partial<View>): View => ({
  line: s(key),
  fault: true,
  ...more,
});

export interface Input {
  status: ProximityStatus | null;
  f: Facts | null;
  unreachable: boolean;
  /** Why, when the car itself said so. */
  reason: string;
  saving: boolean;
  /** Saving, but only reading so far. */
  reading: boolean;
  /** It went off by itself: when it was turned on, or later. */
  stopped: '' | 'start' | 'stop';
  staleSince: number;
  now: number;
}

export function simpleState(x: Input): View {
  const { status, f } = x;
  const again = { button: s('check_again'), fix: 'refresh' } as const;
  if (x.unreachable)
    return {
      line: s('unreachable'),
      text: x.reason || s('paused'),
      button: s('try_again'),
      fix: 'refresh',
    };
  if (!status || !f) return { line: s('checking') };
  if (x.saving) return { line: s(x.reading ? 'checking' : 'saving') };
  if (f.unavailable) return { line: s(f.on ? 'detect_only' : 'unavailable') };
  const unpaired = f.lost
    ? s('unpaired', { name: phoneLabel(f.lost, savedPhones(status)) })
    : '';
  if (!f.on && x.stopped)
    return fault(x.stopped === 'start' ? 'not_started' : 'stopped', {
      text: unpaired || failureText(status),
      button: s('turn_on_again'),
      fix: 'turnOn',
    });
  const c = status.config ?? {};
  const zones = status.safeZones ?? {};
  const runtime = status.runtime ?? {};
  const keepOn = {
    text: s('bluetooth_ask'),
    button: s('keep_on'),
    fix: 'keepBluetooth',
  } as const;
  if (f.keyInside) {
    const byPhone =
      f.live &&
      f.unlock &&
      f.phone &&
      !f.lost &&
      c.keepBluetoothOn === true &&
      !f.radioOff &&
      zones.unlock?.allowed !== false &&
      !!runtime.collectorFresh &&
      !status.blockedBy;
    return fault(byPhone ? 'key_inside_phone' : 'key_inside');
  }
  if (!f.on) {
    if (!f.source)
      return {
        line: s(supports(status, 'bluetooth') ? 'off_no_phone' : 'off_no_key'),
      };
    if (!f.acts) return { line: s('off_no_action') };
    if (unpaired) return { line: s('off'), text: unpaired, ...again };
    return {
      line: s('off'),
      ...(f.phone && c.keepBluetoothOn !== true && keepOn),
    };
  }
  if (status.blockedBy === 'service_mode') return fault('service_mode');
  if (status.blockedBy === 'low_battery') return fault('low_battery');
  if (status.blockedBy === 'di5_keep_alive_off')
    return fault('di5_off', {
      text: s('di5_fix'),
      button: s('turn_on'),
      fix: 'keepAwake',
    });
  if (status.blockedBy) return fault('car_on_only');
  if (!f.source) return fault('no_source');
  if (!f.acts) return fault('nothing');

  // What is left when the phones can't work.
  const rest =
    f.key && keyDetectorFailed(status)
      ? 'not_working'
      : !f.key || !f.live || (!f.unlock && !f.keyLocks)
      ? 'phone_not_working'
      : c.lockEnabled === true && !f.keyLocks
      ? 'key_only_no_lock'
      : 'key_only';
  if (f.phone && c.keepBluetoothOn !== true) return fault(rest, keepOn);
  if (f.radioOff) return fault(rest, { text: s('radio_off'), ...again });
  if (unpaired)
    // The other phones still work.
    return f.phones.length > 1 && runtime.collectorFresh
      ? { line: unpaired, fault: true, ...again }
      : fault(rest, { text: unpaired, ...again });
  if (isBroken(status, f.phone)) {
    if (x.now - x.staleSince < SETTLE_MS) return { line: s('checking') };
    if (!f.phone) return fault('key_not_found', again);
    // The same car app reads the key: it is claimed only while that reports.
    return fault(
      status.keyFob?.active === true && f.key ? rest : 'not_working',
      {
        text: Platform.OS === 'web' ? s('open_on_car') : '',
        ...again,
      },
    );
  }
  if (!f.live) {
    const tried = lastCommand(status);
    const done = tried?.status === 'dry_run' ? tried : null;
    return {
      line: !done
        ? s('practice')
        : s(done.action === 'lock' ? 'practice_locked' : 'practice_unlocked', {
            time: timeOfDay(done.at),
          }),
      text: s(done ? 'practice_works' : 'practice_how'),
      button: s('start'),
      fix: 'start',
    };
  }
  const problem = commandProblem(status, f);
  if (problem) return problem;
  // Where Bluetooth is off for a safe place, only the key could still unlock.
  const radioZone = !f.key && !!runtime.bluetoothRuntime?.safeZoneDisabled;
  const lockPaused = f.lock && zones.lock?.allowed === false;
  const unlockPaused =
    f.unlock && (radioZone || zones.unlock?.allowed === false);
  if (lockPaused || unlockPaused)
    return {
      line: s(
        lockPaused && unlockPaused
          ? 'zone_both'
          : lockPaused
          ? 'zone_lock'
          : 'zone_unlock',
      ),
    };
  return {
    line: s(f.unlock && f.lock ? 'on' : f.unlock ? 'on_unlock' : 'on_lock'),
  };
}
