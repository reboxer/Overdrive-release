// Shared: the Face ID or fingerprint lock on remote actions: its settings, adding a phone on the car's screen, and
// adding this phone in its browser with the car's code.
import { create } from 'zustand';
import {
  endPairing,
  finishRegistration,
  getStepUp,
  readPairing,
  removePhone,
  saveStepUp,
  startPairing,
  startRegistration,
  type StepUpAction,
  type StepUpPhone,
  type StepUpReply,
  type StepUpStatus,
} from '@api/endpoints/stepUp';
import { tr } from '@i18n/useT';
import { canCreate, createPasskey, HOST } from '@platform/passkey';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';

const say = (key: string) => tr(`stepup.${key}`);

interface Pair {
  id: string;
  state: 'waiting' | 'ready' | 'used' | 'added' | 'expired';
  code: string;
  expiresAt: number;
}
interface Passkey {
  registrationId: string;
  publicKey: Record<string, unknown>;
  label: string;
  failed: boolean;
  /** Made, but not taken by the car yet. */
  made?: object;
}
interface StepUp {
  /** null: this car doesn't have the lock (or hasn't said yet). */
  status: StepUpStatus | null;
  busy: boolean;
  pair: Pair | null;
  formOpen: boolean;
  passkey: Passkey | null;
  result: { text: string; bad: boolean } | null;
}
export const useStepUp = create<StepUp>(() => ({
  status: null,
  busy: false,
  pair: null,
  formOpen: false,
  passkey: null,
  result: null,
}));
const get = useStepUp.getState;
const set = useStepUp.setState;

type Data = StepUpReply<object>['data'];
const codeOf = (d: Data) => d?.code ?? d?.error ?? '';
const errorText = (d: Data) => d?.message || say('error_generic');
const complain = (d: Data) =>
  showToast(
    errorText(d),
    /^step_up_(busy|cancelled)$/.test(codeOf(d)) ? 'info' : 'error',
  );

let revision = 0;

function adopt(data: Partial<StepUpStatus> | null) {
  revision++;
  if (!Array.isArray(data?.credentials)) return;
  set({
    status: {
      ...data,
      enabled: !!data.enabled,
      actions: data.actions ?? {},
      caller: data.caller ?? {},
      credentials: data.credentials,
    },
  });
}

export async function readStepUp() {
  const mine = ++revision;
  const r = await getStepUp();
  if (mine !== revision) return;
  // An older car doesn't know it; no answer at all changes nothing.
  if (r.ok) adopt(r.data);
  else if (r.status) set({ status: null });
}

async function save(send: Promise<StepUpReply<StepUpStatus>>) {
  set({ busy: true });
  const r = await send;
  set({ busy: false });
  if (r.ok) adopt(r.data);
  else complain(r.data);
  readStepUp();
}

export const switchLock = (enabled: boolean) =>
  !get().busy && save(saveStepUp({ enabled }));
export const switchAction = (action: StepUpAction, on: boolean) =>
  !get().busy && save(saveStepUp({ actions: { [action]: on } }));

export async function forgetPhone(phone: StepUpPhone) {
  const { busy, status } = get();
  if (busy || !status) return;
  const last = status.enabled && status.credentials.length === 1;
  const sure = await confirmDialog({
    title: phone.label || say('phone_remove'),
    body: say(last ? 'remove_last_confirm' : 'phone_remove_confirm'),
    confirmLabel: say('phone_remove'),
    cancelLabel: say('cancel'),
    danger: true,
  });
  if (sure && !get().busy) save(removePhone(phone.id));
}

// ---- On the car's screen: a code for the new phone

const USED_FOR_MS = 180000;
const live = (p: Pair | null): p is Pair =>
  !!p && ['waiting', 'ready', 'used'].includes(p.state);
export const canPair = (s: StepUpStatus | null) =>
  s?.caller.canPair === true && s.remoteViewActive !== true;

let known: string[] = [];
let usedUntil = 0;
let watched = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const next = () => {
  clearTimeout(timer);
  const { pair, status } = get();
  if (watched && live(pair) && canPair(status))
    timer = setTimeout(follow, pair.state === 'used' ? 2000 : 1000);
};

async function follow() {
  const before = get().pair;
  if (!live(before)) return;
  if (before.state === 'used') await readStepUp();
  const { pair, status } = get();
  if (pair?.id !== before.id || !live(pair)) return;
  // The phone is on the list: done, whatever the code's own state says.
  if (
    pair.state === 'used' &&
    status?.credentials.some(c => !known.includes(c.id))
  )
    return set({ pair: { ...pair, state: 'added' } });
  const { status: http, data } = await readPairing(pair.id);
  if (get().pair !== pair) return next();
  if (http === 403) {
    stopPairing();
    return readStepUp();
  }
  if (http === 200 && data?.state) {
    const state = /^(waiting|ready|used)$/.test(data.state)
      ? (data.state as Pair['state'])
      : 'expired';
    if (state === 'used' && pair.state !== 'used')
      usedUntil = Date.now() + USED_FOR_MS;
    set({
      pair: {
        ...pair,
        state: state === 'used' && Date.now() >= usedUntil ? 'expired' : state,
        code: data.code ?? pair.code,
        expiresAt: Number(data.expiresAt) || pair.expiresAt,
      },
    });
  } else if (http >= 400 && http < 500)
    set({ pair: { ...pair, state: 'expired' } });
  next();
}

/** The code is only followed while its page is on screen. */
export function watchPairing(on: boolean) {
  watched = on;
  if (on) next();
  else clearTimeout(timer);
}

export async function addPhone() {
  const { busy, status, pair } = get();
  if (busy || !canPair(status) || pair?.state === 'used') return;
  known = status!.credentials.map(c => c.id);
  set({ busy: true, pair: null });
  const { ok, data } = await startPairing();
  set({ busy: false });
  if (!ok || !data?.pairingId) {
    complain(data);
    return readStepUp();
  }
  set({
    pair: {
      id: String(data.pairingId),
      state: data.state === 'ready' ? 'ready' : 'waiting',
      code: '',
      expiresAt: Number(data.expiresAt) || 0,
    },
  });
  next();
}

export async function stopPairing() {
  const { pair } = get();
  clearTimeout(timer);
  if (!live(pair)) return set({ pair: null });
  const r = await endPairing(pair.id);
  if (get().pair?.id !== pair.id) return;
  if (r.status === 409 && codeOf(r.data) === 'step_up_already_added') {
    set({ pair: { ...pair, state: 'added' } });
    readStepUp();
  } else set({ pair: null });
}

// ---- In this phone's browser

/** The digit of any script's number, by the code of its zero. */
const ZEROS = [
  0x30, 0x660, 0x6f0, 0x7c0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66,
  0xce6, 0xd66, 0xde6, 0xe50, 0xed0, 0xf20, 0x1040, 0x17e0, 0x1810, 0xff10,
];
const digits = (text: string) =>
  Array.from(text, c => {
    const at = c.charCodeAt(0);
    const zero = ZEROS.find(z => at >= z && at <= z + 9);
    return zero === undefined ? '' : String(at - zero);
  }).join('');

/** The car keeps a registration for three minutes. */
const LAPSE_MS = 170000;
let lapse: ReturnType<typeof setTimeout> | undefined;

const fail = (text: string) => set({ result: { text, bad: true } });

export const openForm = (formOpen: boolean) => set({ formOpen, result: null });

export async function sendCode(typed: string, name: string) {
  if (get().busy || get().passkey) return;
  const code = digits(typed);
  if (code.length !== 6) return fail(say('wrong_code'));
  if (!canCreate()) return fail(say('not_supported'));
  set({ busy: true, result: null });
  const label = name.trim();
  const { ok, data } = await startRegistration({ code, rpId: HOST, label });
  set({ busy: false });
  if (!ok || !data?.registrationId || !data.publicKey)
    return fail(errorText(data));
  const { registrationId, publicKey } = data;
  set({
    formOpen: false,
    passkey: { registrationId, publicKey, label, failed: false },
  });
  clearTimeout(lapse);
  lapse = setTimeout(expire, LAPSE_MS);
}

function expire() {
  const { passkey, busy } = get();
  if (!passkey) return;
  if (busy) return void (lapse = setTimeout(expire, 5000));
  if (passkey.made) return void finish(passkey);
  dropPasskey();
  fail(say('pair_expired'));
}
export function dropPasskey() {
  clearTimeout(lapse);
  set({ passkey: null });
}

const WHY: Record<string, string> = {
  InvalidStateError: 'already_added',
  NotAllowedError: 'setup_cancelled',
  AbortError: 'setup_cancelled',
  NotSupportedError: 'not_supported',
  SecurityError: 'not_supported',
};

export async function makePasskey() {
  const { passkey, busy } = get();
  if (!passkey || busy) return;
  if (passkey.made) return finish(passkey);
  // The prompt first: it has to follow the tap directly.
  const prompt = createPasskey(passkey.publicKey);
  set({ busy: true, result: null });
  try {
    const made = {
      registrationId: passkey.registrationId,
      label: passkey.label,
      ...(await prompt),
    };
    const ready = { ...passkey, made };
    set({ busy: false, passkey: ready });
    await finish(ready);
  } catch (e) {
    const name = (e as Error)?.name;
    set({ busy: false, passkey: { ...passkey, failed: true } });
    if (name === 'InvalidStateError') dropPasskey();
    fail(say(WHY[name] ?? 'error_generic'));
  }
}

async function finish(passkey: Passkey) {
  set({ busy: true, result: null });
  let r = await finishRegistration(passkey.made!);
  let added = r.ok;
  let unsure = !r.ok && (r.status === 0 || r.status >= 500);
  let asked = false;
  if (
    !added &&
    !unsure &&
    (r.status === 410 ||
      /^step_up_(code_expired|already_added)$/.test(codeOf(r.data)))
  ) {
    // An earlier try may have reached the car: its list says so.
    asked = true;
    const now = await getStepUp();
    if (!now.ok) unsure = true;
    else if (
      now.data?.credentials?.some(
        c => c.id === (passkey.made as { id: string }).id,
      )
    ) {
      added = true;
      r = now;
    }
  }
  set({ busy: false });
  if (unsure) set({ passkey: { ...passkey, failed: true } });
  else dropPasskey();
  if (added) {
    adopt(r.data);
    set({ result: { text: say('added_ok'), bad: false } });
  } else fail(unsure || asked ? errorText(r.data) : say('start_on_car'));
  readStepUp();
}
