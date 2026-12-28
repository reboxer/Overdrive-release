// Shared: the BYD account link, for the page and its header badge.
import { create } from 'zustand';
import {
  clearBydCloud,
  getBydCloud,
  setCloudDataMerge,
  setUpBydCloud,
  signInBydCloudAgain,
  testBydCloud,
  type BydCloudAccount,
  type BydCloudStatus,
} from '@api/endpoints/bydCloud';
import { queries, readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { confirm } from '@components/dialog/dialog';
import type { StatusMessage } from '@components/rows/StatusLine';
import { askedToSignIn } from '@auth/signInGate';

const SLOW_MS = 60000;
const text = (key: string, vars: Record<string, string> = {}) =>
  tr(`surveillance.${key}`, vars);

const KEY = ['bydCloud'];
export const useCloudStatus = () => useRead(KEY, getBydCloud, { every: 15000 });

interface CloudState {
  /** The change under way. */
  busy: 'save' | 'test' | 'other' | null;
  message: StatusMessage | null;
}

export const useBydCloud = create<CloudState>(() => ({
  busy: null,
  message: null,
}));
const { getState: get, setState: set } = useBydCloud;

let hide: ReturnType<typeof setTimeout> | undefined;

/** Errors stay; anything else goes away after a while. */
function say(kind: StatusMessage['kind'], message: string) {
  clearTimeout(hide);
  set({ message: { kind, text: message } });
  if (kind !== 'error') hide = setTimeout(() => set({ message: null }), 8000);
}

/** One change at a time. `late` is said when a slow one gets no answer in time. */
async function change(
  busy: NonNullable<CloudState['busy']>,
  work: (signal: AbortSignal) => Promise<void>,
  late?: string,
) {
  if (get().busy) return;
  set({ busy });
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), SLOW_MS);
  try {
    await work(abort.signal);
  } catch (e) {
    if (abort.signal.aborted && late) say('info', late);
    else if (!askedToSignIn(e)) say('error', tr('offline.car_unreachable'));
  } finally {
    clearTimeout(timer);
  }
  await readAgain(KEY);
  set({ busy: null });
}

/** True when BYD accepted the account. */
export async function saveAccount(account: BydCloudAccount): Promise<boolean> {
  let done = false;
  if (!account.username) {
    say('error', text('byd_email_required'));
    return done;
  }
  const { configured } = queries.getQueryData<BydCloudStatus>(KEY) ?? {};
  if (!configured && !(account.password && account.controlPin)) {
    say('error', text('byd_pwd_pin_required'));
    return done;
  }
  await change(
    'save',
    async signal => {
      say('info', text('byd_save_progress'));
      const r = await setUpBydCloud(account, signal);
      done = r.success;
      if (done) say('success', text('byd_save_verified', { vin: r.vin ?? '' }));
      else say('error', r.error || text('byd_save_failed'));
    },
    text('byd_request_long'),
  );
  return done;
}

export const testAccount = () =>
  change(
    'test',
    async signal => {
      say('info', text('byd_test_progress'));
      const r = await testBydCloud(signal);
      if (r.success) say('success', text('byd_test_sent'));
      else say('error', r.error || text('byd_test_failed'));
    },
    text('byd_test_check_car'),
  );

export async function signInAgain() {
  const again = tr('byd_cloud.sign_in_again');
  const ok = await confirm({
    title: again,
    message: tr('byd_cloud.sign_in_again_confirm'),
    confirmLabel: again,
    cancelLabel: tr('common.cancel'),
  });
  if (!ok) return;
  await change('other', async () => {
    const r = await signInBydCloudAgain();
    if (r.success) say('success', r.message || tr('common.done'));
    else say('error', r.error || tr('common.error'));
  });
}

/** True when it was cleared. */
export async function clearAccount(): Promise<boolean> {
  let done = false;
  const ok = await confirm({
    title: text('byd_clear_creds_title'),
    message: text('byd_clear_creds_body'),
    confirmLabel: tr('common.clear'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!ok) return done;
  await change('other', async () => {
    const r = await clearBydCloud();
    done = r.success;
    if (done) say('info', text('byd_creds_cleared'));
    else say('error', r.error || tr('common.error'));
  });
  return done;
}

export const setMerge = (on: boolean) =>
  change('other', async () => {
    const r = await setCloudDataMerge(on);
    if (!r.success)
      say('error', r.error || tr('byd_cloud.setting_save_failed'));
  });
