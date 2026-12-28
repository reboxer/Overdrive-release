// Shared: the Telegram bot's setup, for the page and its header badge.
import { create } from 'zustand';
import {
  clearTelegram,
  connectTelegram,
  getTelegram,
  newTelegramPin,
  saveTelegramPrefs,
  unpairTelegram,
  type TelegramStatus,
} from '@api/endpoints/telegram';
import { queries, readAgain, showNow } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import type { StatusMessage } from '@components/rows/StatusLine';
import { askedToSignIn } from '@auth/signInGate';

interface TelegramState {
  busy: boolean;
  /** Under the token, and under the PIN. */
  botMessage: StatusMessage | null;
  pinMessage: StatusMessage | null;
}

export const useTelegram = create<TelegramState>(() => ({
  busy: false,
  botMessage: null,
  pinMessage: null,
}));
const { getState: get, setState: set } = useTelegram;
const text = (key: string) => tr(`telegram.${key}`);

const KEY = ['telegram'];

async function read(): Promise<TelegramStatus> {
  const status = await getTelegram();
  if (queries.getQueryData<TelegramStatus>(KEY)?.pendingPin && status.paired)
    showToast(text('pair_success'), 'success');
  return status;
}

export const useTelegramStatus = () =>
  useRead(KEY, read, {
    // Someone may be sending the PIN to the bot right now.
    every: s => (s?.pendingPin && !s.paired ? 3000 : 15000),
  });

/** One change at a time; `failed` shows an error where the button is. */
async function change(work: () => Promise<void>, failed: () => void) {
  if (get().busy) return;
  set({ busy: true });
  try {
    await work();
  } catch (e) {
    if (!askedToSignIn(e)) failed();
  }
  await readAgain(KEY);
  set({ busy: false });
}

/** True when the token was taken. */
export async function connectBot(typed: string): Promise<boolean> {
  const token = typed.trim();
  const say = (kind: StatusMessage['kind'], message: string) =>
    set({ botMessage: { kind, text: message } });
  if (!token) {
    say('error', text('token_required'));
    return false;
  }
  let done = false;
  say('info', text('testing'));
  await change(
    async () => {
      const r = await connectTelegram(token);
      done = r.success;
      if (!done) return say('error', r.error || text('connect_failed'));
      say('success', text('connected'));
      showToast(text('connected'), 'success');
    },
    () => say('error', text('connect_failed')),
  );
  return done;
}

export const makePin = () =>
  change(
    async () => {
      const r = await newTelegramPin();
      set({
        pinMessage: r.success
          ? null
          : { kind: 'error', text: r.error || text('pin_failed') },
      });
    },
    () => set({ pinMessage: { kind: 'error', text: text('pin_failed') } }),
  );

async function removeAfterAsking(
  ask: { title: string; message: string },
  send: typeof clearTelegram,
  done: string,
) {
  const ok = await confirm({
    ...ask,
    confirmLabel: ask.title,
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  const failed = () => showToast(tr('errors.save_failed'), 'error');
  await change(async () => {
    const r = await send();
    if (!r.success) return failed();
    set({ botMessage: null, pinMessage: null });
    showToast(done, 'success');
  }, failed);
}

export const clearBot = () =>
  removeAfterAsking(
    { title: text('clear_token'), message: text('confirm_clear') },
    clearTelegram,
    text('cleared'),
  );

export const unpair = () =>
  removeAfterAsking(
    { title: text('unpair'), message: text('confirm_unpair') },
    unpairTelegram,
    text('unpaired'),
  );

export const setAutoStart = (on: boolean) => {
  const show = (autoStartAccOff: boolean) =>
    showNow<TelegramStatus>(KEY, s => ({ ...s, autoStartAccOff }));
  const failed = () => {
    show(!on);
    showToast(text('prefs_save_failed'), 'error');
  };
  show(on);
  return change(async () => {
    const r = await saveTelegramPrefs({ autoStartAccOff: on });
    if (!r?.success) return failed();
    showToast(text('prefs_saved'), 'success');
  }, failed);
};
