// Browser: the car's Wi-Fi switch on the Dashboard.
import { useState } from 'react';
import { useTimer } from '@hooks/useTimer';
import { getWifi, setWifi } from '@api/endpoints/browserDashboard.web';
import { dropReads, queries, readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { useRead } from '@hooks/useRead';
import { confirmDialog } from '@components/dialog/ConfirmDialog';

const EVERY_MS = 30000;
/** The radio needs a moment before it reports its new state. */
const SETTLE_MS = 3000;

interface Wifi {
  /** null: the car can't say, so there is no switch. */
  on: boolean | null;
  /** The car keeps it off while parked. */
  held: boolean;
  /** A saved network can be joined from here. */
  joins: boolean;
  busy: boolean;
  toggle: (on: boolean) => void;
}

type State = Pick<Wifi, 'on' | 'held' | 'joins'>;
export const WIFI = ['wifi'];
const KEY = WIFI;
const UNKNOWN: State = { on: null, held: false, joins: false };

async function read(): Promise<State> {
  const r = await getWifi().catch(() => null);
  return r?.success && typeof r.enabled === 'boolean'
    ? {
        on: r.enabled,
        held: r.autoEnable === false,
        joins: r.manualJoinAvailable === true,
      }
    : UNKNOWN;
}

export function useWifi(): Wifi {
  const { data } = useRead(KEY, read, { every: EVERY_MS });
  const [busy, setBusy] = useState(false);
  const timer = useTimer();

  const toggle = async (on: boolean) => {
    if (busy) return;
    if (
      !on &&
      !(await confirmDialog({
        title: tr('dashboard.wifi_turn_off'),
        body: tr('dashboard.wifi_off_confirm'),
        confirmLabel: tr('dashboard.wifi_turn_off'),
        cancelLabel: tr('common.cancel'),
      }))
    )
      return;
    setBusy(true);
    await dropReads(KEY);
    const r = await setWifi(on).catch(() => null);
    await dropReads(KEY);
    setBusy(false);
    if (r?.success)
      queries.setQueryData<State>(KEY, now => ({
        on,
        held: !on,
        joins: !!now?.joins,
      }));
    else showToast(tr('dashboard.wifi_toggle_failed'), 'error');
    timer.start(() => readAgain(KEY), SETTLE_MS);
  };
  return { ...(data ?? UNKNOWN), busy, toggle };
}
