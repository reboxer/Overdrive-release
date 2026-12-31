// Shared: what the live cards say, worked out from the car's last status. A reading only counts while it is
// fresh: anything old or unproven is shown as unknown, never as near or away.
import { sameAddress, say, supports } from '../proximityDraft';
import { type Live, secs, signalText } from './common';
import { keyFobView } from './keyFob';
import {
  signalFor,
  signalProof,
  savedPhonesActive,
  pausedByCar,
  reasonText,
  leavingProgress,
  stateWord,
} from './phones';

export function liveView(live: Live) {
  const { status, draft, viewAddress } = live;
  const { config } = status;
  const enabled = !!config?.enabled;
  const fob = keyFobView(live);
  const s = signalFor(status, viewAddress);
  const p = signalProof(s, status, live.receivedAt, live.now);
  const phones = savedPhonesActive(status);
  const carOn = pausedByCar(live);
  const bluetooth = supports(status, 'bluetooth');
  const bluetoothOff = config?.keepBluetoothOn !== true;
  const stale = enabled && (!phones || !p.fresh);
  const connected = s.connected === true && phones && p.usable;
  const away = phones && p.confirmedAway;
  const leaving = phones && p.leaving;
  const selected = draft.phones.find(x => sameAddress(x.address, viewAddress));
  const nearTrigger = config?.unlockTrigger === 'near';
  const reconnect =
    !connected && selected?.enabled && s.reason !== 'phone_disabled'
      ? s.reconnect?.reason
      : undefined;
  const reading = enabled && connected && p.rssi && !stale;

  let place: 'NEAR' | 'AWAY' | 'UNKNOWN' | 'DISABLED' = 'UNKNOWN';
  if (!enabled) place = 'DISABLED';
  else if (stale) place = 'UNKNOWN';
  else if (away) place = 'AWAY';
  else if (reading && s.state?.toUpperCase() === 'NEAR') place = 'NEAR';
  else if (reading && s.state?.toUpperCase() === 'AWAY') place = 'AWAY';

  let label = say(
    {
      NEAR: 'state_nearby',
      AWAY: 'state_away_title',
      DISABLED: 'state_disabled',
      UNKNOWN: 'state_unknown',
    }[place],
  );
  let detail: string;
  if (!enabled) detail = say('reason_disabled');
  else if (s.reason === 'vehicle_ineligible') detail = reasonText(s.reason);
  else if (stale) detail = reasonText('stale');
  else if (away)
    detail =
      say('phone_disconnection_confirmed_detail') + leavingProgress(s, draft);
  else if (leaving)
    detail = say('phone_disconnection_pending') + leavingProgress(s, draft);
  else if (!p.usable)
    detail =
      s.radioOn === false && s.radioReadKnown !== false
        ? reasonText('radio_off')
        : say('phone_connection_unconfirmed_detail');
  else if (!connected)
    detail =
      reconnect === 'unsupported_platform'
        ? say('reconnect_unsupported')
        : reasonText(reconnect || s.reason || 'disconnected');
  else if (
    reading &&
    s.candidate &&
    s.candidate !== s.state &&
    s.candidate !== 'UNKNOWN'
  )
    detail = draft.advanced
      ? say('confirming_candidate', {
          state: stateWord(s.candidate),
          n: secs(s.stableForMs),
        })
      : say(
          s.candidate === 'NEAR'
            ? 'confirming_phone_nearby'
            : 'confirming_phone_away',
        );
  else if (place === 'NEAR')
    detail = say(
      nearTrigger
        ? 'reason_stable_near'
        : s.armed
        ? 'stable_near_armed'
        : 'stable_near_unarmed',
    );
  else if (place === 'AWAY')
    detail = say(s.armed ? 'stable_away_armed' : 'reason_stable_away');
  else detail = reasonText(s.reason);

  let paused = false;
  const pause = (labelKey: string, detailKey: string) => {
    label = say(labelKey);
    detail = say(detailKey);
    place = 'UNKNOWN';
    paused = true;
  };
  if (carOn) pause('phone_proximity_paused', 'phone_vehicle_on_detail');
  if (enabled && !bluetooth)
    pause('keyfob_unavailable', 'phone_proximity_unsupported');
  else if (enabled && bluetoothOff)
    pause('phone_proximity_paused', 'phone_proximity_bluetooth_off');
  const fobOnly =
    supports(status, 'keyFob') && config?.keyFobEnabled === true && !phones;
  if (enabled && fobOnly) {
    ({ label, detail } = fob);
    place = fob.near ? 'NEAR' : 'UNKNOWN';
  }

  const title = !enabled
    ? 'monitoring_disabled_title'
    : !bluetooth
    ? 'phone_proximity_unavailable_title'
    : bluetoothOff
    ? 'phone_proximity_paused_title'
    : carOn
    ? 'phone_vehicle_on_title'
    : away
    ? 'phone_away_title'
    : leaving
    ? 'phone_departure_confirming_title'
    : !connected
    ? 'waiting_for_phone_title'
    : place === 'NEAR'
    ? 'phone_nearby_title'
    : place === 'AWAY'
    ? 'phone_away_title'
    : paused
    ? 'phone_paused_title'
    : 'phone_unknown_title';

  const rssi = phones && enabled && p.rssi;
  const departureWindow = (config?.windowMs || 6000) / 1000;
  const evidence = say('phone_disconnect_lock_evidence');
  const { runtime } = status;
  const because = (text: string) => say('enabled_detail', { detail: text });
  const master = !enabled
    ? say(
        runtime?.cleanupPending
          ? 'master_cleanup_pending'
          : 'master_off_detail',
      )
    : phones && runtime?.active && status.preheatUnlockActive
    ? say('preheat_monitoring')
    : phones && !runtime?.active
    ? // Approved phones nobody listens for: never "Monitoring approved phones".
      because(reasonText(runtime?.reason || 'waiting_for_collector'))
    : fob.active
    ? say(
        fobOnly
          ? 'master_monitoring_keyfob'
          : 'master_monitoring_phones_keyfob',
      )
    : phones
    ? say('master_monitoring_phones')
    : runtime?.active && !fobOnly
    ? say('proximity_sources_paused')
    : fobOnly
    ? because(fob.detail)
    : bluetoothOff
    ? say('phone_proximity_bluetooth_off')
    : because(reasonText(runtime?.reason || s.reason));

  return {
    enabled,
    fob,
    title: !(enabled && fobOnly)
      ? say(title)
      : fob.active
      ? say('keyfob_monitoring_title')
      : fob.label,
    label,
    detail,
    master,
    connected,
    connection: !viewAddress
      ? say('state_not_selected')
      : carOn
      ? say('phone_proximity_paused')
      : say(
          !p.usable
            ? 'state_unknown'
            : connected
            ? 'state_connected'
            : 'state_disconnected',
        ),
    raw: rssi ? signalText(s.rawRssi) : '—',
    filtered: rssi ? signalText(s.filteredRssi) : '—',
    filterNote: away
      ? evidence
      : s.filterKind === 'arrival'
      ? say('filter_unlock', { n: (config?.nearWindowMs || 2000) / 1000 })
      : say('filter_lock', { n: departureWindow }),
    age:
      !enabled || p.age === null
        ? '—'
        : p.age < 1000
        ? say('seconds_under_one')
        : say('seconds_short', { n: Math.floor(p.age / 1000) }),
    freshness: !enabled
      ? say('no_reading')
      : carOn
      ? say('phone_vehicle_on')
      : stale
      ? say('reading_expired')
      : away || leaving
      ? say('phone_connection_evidence_fresh')
      : !p.usable
      ? say('phone_connection_unconfirmed')
      : say('fresh_samples', { count: s.sampleCount || 0 }),
    // Two fresh Near readings are the least that can unlock.
    arrival: say('diagnostics_unlock', {
      signal: rssi ? signalText(s.arrivalFilteredRssi) : '—',
      count: rssi ? s.nearSampleCount || 0 : 0,
      n: rssi ? secs(s.nearStableForMs) : 0,
    }),
    departure: away
      ? evidence + leavingProgress(s, draft)
      : leaving
      ? say('phone_disconnect_lock_pending') + leavingProgress(s, draft)
      : say('diagnostics_lock', {
          signal: rssi ? signalText(s.departureFilteredRssi) : '—',
          n: departureWindow,
        }),
    armed: say(
      nearTrigger
        ? 'departure_not_required'
        : enabled && s.armed && !stale && (connected || away)
        ? 'armed_for_return'
        : 'disarmed',
    ),
    mode: say(
      config?.dryRun === false ? 'automatic_actions' : 'monitor_preview',
    ),
    radioNote: say(
      !supports(status, 'bluetoothReconnect')
        ? 'radio_note_unsupported'
        : bluetoothOff
        ? 'radio_note_bluetooth_off'
        : enabled
        ? 'radio_note_active'
        : 'radio_note_master_off',
    ),
    canCapture:
      reading &&
      bluetooth &&
      !!selected?.enabled &&
      draft.advanced &&
      !!config.advancedMode &&
      (s.sampleCount || 0) >= 3,
  };
}
