// Shared: the Bluetooth radio in words.
import type { BluetoothRadio } from '@api/endpoints/remoteAccess';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';

type RadioState =
  | 'on'
  | 'off'
  | 'turning_on'
  | 'turning_off'
  | 'stale'
  | 'unavailable'
  | 'unknown';

const RADIO: Record<number, RadioState> = {
  10: 'off',
  11: 'turning_on',
  12: 'on',
  13: 'turning_off',
};

const RADIO_LABEL: Record<RadioState, string> = {
  on: 'status.on',
  off: 'status.off',
  turning_on: 'status.bluetooth_turning_on',
  turning_off: 'status.bluetooth_turning_off',
  stale: 'status.stale',
  unavailable: 'status.unavailable',
  unknown: 'status.unknown',
};

/** What the radio really does, never the saved setting. */
export function radioView(
  radio: BluetoothRadio | undefined,
  extraAge: number,
  unreachable: boolean,
): { state: RadioState; label: string; detail: string } {
  const native = RADIO[radio?.state ?? 0];
  const age = finite(radio?.ageMs) && radio.ageMs >= 0 ? radio.ageMs : null;
  const fresh =
    !unreachable &&
    radio?.available === true &&
    radio.fresh === true &&
    age !== null &&
    age + extraAge <= (radio.maxAgeMs || 15000);
  const state: RadioState = native
    ? fresh
      ? native
      : 'stale'
    : radio?.status === 'unavailable'
    ? 'unavailable'
    : 'unknown';
  return {
    state,
    label: tr(RADIO_LABEL[state]),
    detail:
      state === 'stale'
        ? tr('status.bluetooth_last_reported', {
            state: tr(RADIO_LABEL[native]),
          })
        : tr(
            state === 'unknown'
              ? 'status.bluetooth_waiting'
              : state === 'unavailable'
              ? 'status.bluetooth_unavailable'
              : 'status.bluetooth_radio',
          ),
  };
}
