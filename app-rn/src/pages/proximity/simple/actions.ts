// Shared: the Simple page's switches. Each sends only its own settings, read afresh first, and asks when it could
// lock or unlock the car now. The question can stand for a while, so a yes counts only for what it said.
import {
  getProximity,
  type PhoneProfile,
  type ProximityConfig,
} from '@api/endpoints/remoteAccess';
import { apiPost } from '@api/client';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { draftPhone, sameAddress, say, type Draft } from '../proximityDraft';
import {
  accept,
  errorText,
  readStatus,
  send,
  useProximity,
} from '../proximityStore';
import { factsOf, lostPhoneLocks, phoneLabel, savedPhones } from './facts';
import type { Fix } from './state';

const { getState: get, setState: set } = useProximity;
const s = (key: string, vars?: Record<string, unknown>) =>
  say(`simple_${key}`, vars);

function now() {
  const { status, devices, receivedAt } = get();
  if (!status) throw new Error(s('unreachable'));
  return {
    status,
    c: status.config ?? {},
    f: factsOf(status, devices, receivedAt, false),
  };
}

// ---- Saving ----

const IN_DRAFT: [keyof ProximityConfig, keyof Draft][] = [
  ['unlockEnabled', 'unlock'],
  ['lockEnabled', 'lock'],
  ['dryRun', 'preview'],
  ['keyFobEnabled', 'keyFob'],
  ['keyFobLockEnabled', 'keyFobLock'],
  ['lockWithKeyInside', 'lockWithKeyInside'],
  ['phonePriority', 'phonePriority'],
];

/** Rules being edited get the change too, or Save rules would undo it. */
function keepInDraft(patch: ProximityConfig, address?: string) {
  const { dirty, draft, status, offline } = get();
  if (!dirty || !draft || !status) return;
  const c = status.config ?? {};
  // Without an answer the draft takes the safe side: off stays off, and it only watches.
  const next: Partial<Record<keyof Draft, unknown>> = {};
  for (const [key, field] of IN_DRAFT)
    if (key in patch)
      next[field] =
        offline && patch[key] === false ? key === 'dryRun' : c[key] === true;
  let { phones } = draft;
  const saved =
    address && savedPhones(status).find(p => sameAddress(p.address, address));
  if (saved) {
    const off =
      offline &&
      patch.phones?.some(p => sameAddress(p.address, address) && !p.enabled);
    const enabled = !!saved.enabled && !off;
    phones = phones.some(p => sameAddress(p.address, address))
      ? phones.map(p =>
          sameAddress(p.address, address) ? { ...p, enabled } : p,
        )
      : [...phones, draftPhone(saved)];
  }
  set({ draft: { ...draft, ...next, phones } as Draft });
}

/** The write may have reached the car: shows what it has now, then the reason. */
async function failed(e: unknown, patch?: ProximityConfig, address?: string) {
  await readStatus();
  if (patch) keepInDraft(patch, address);
  set({ error: errorText(e) });
}

async function write(patch: ProximityConfig, address?: string): Promise<void> {
  const { status, saving } = get();
  if (!status || saving) return;
  const wasOn = !!status.config?.enabled;
  set({ error: '' });
  try {
    const answer = await send(patch, false);
    keepInDraft(patch, address);
    const c = answer.savedConfig ?? answer.config ?? {};
    // The car switches everything off when it can't apply a change, whatever was tapped.
    if (
      c.enabled !== true &&
      patch.enabled !== false &&
      (wasOn || patch.enabled)
    )
      set({ stopped: wasOn ? 'stop' : 'start' });
    else if (
      (Object.keys(patch) as (keyof ProximityConfig)[]).some(
        k => typeof patch[k] === 'boolean' && c[k] !== patch[k],
      )
    )
      throw new Error(s('not_saved'));
  } catch (e) {
    await failed(e, patch, address);
  }
}

// ---- Asking ----

type Ask = (
  title: string,
  words: string[],
  label: string,
  work: () => Promise<void>,
) => Promise<void>;

/** Another screen may have changed the settings. */
async function fresh(): Promise<boolean> {
  const { status, saving } = get();
  if (!status || saving) return false;
  set({ error: '', saving: true, reading: true });
  try {
    accept(await getProximity(), false);
    return true;
  } catch (e) {
    await failed(e);
    return false;
  } finally {
    set({ saving: false, reading: false });
  }
}

/** Works out what to ask on what the car has now, and again after a yes. Without words it just does it. */
async function tap(decide: (ask: Ask) => Promise<void> | void) {
  let agreed = '';
  const run = async () => {
    if (await fresh()) await decide(ask);
  };
  const ask: Ask = async (title, words, label, work) => {
    const question = [title, ...words].join(' ');
    if (question === agreed || (!agreed && !words.length)) return work();
    if (agreed) return set({ error: s('changed') });
    const yes = await confirm({
      title,
      message: words.join(' '),
      confirmLabel: label,
      cancelLabel: tr('common.cancel'),
    });
    agreed = question;
    if (yes) await run();
  };
  await run();
}

/** What starting it can do, the worst first. `phone`: a phone will be able to lock. */
function warnings(lock: boolean, unlock: boolean, phone: boolean): string[] {
  const words: string[] = [];
  if (lock) words.push(s('warn_lock'));
  if (lock && phone && lostPhoneLocks(now().status)) words.push(s('warn_lost'));
  if (unlock) words.push(s('warn_near'));
  return words;
}

// ---- The switches ----

export async function simpleMaster(on: boolean) {
  if (!on) return write({ enabled: false });
  await tap(ask => {
    const { status, c, f } = now();
    const patch: ProximityConfig = { enabled: true };
    if (f.phone && !status.savedConfig?.deviceAddress)
      patch.deviceAddress = f.phones[0].address;
    if (c.dryRun !== false || !f.acts || f.unavailable) return write(patch);
    return ask(
      s('ask_on'),
      warnings(f.lock, f.unlock, f.phone),
      s('turn_on'),
      () => write(patch),
    );
  });
}

export async function simpleUnlock(on: boolean) {
  if (!on) return write({ unlockEnabled: false });
  await tap(ask =>
    ask(
      s('ask_unlock'),
      now().f.live ? warnings(false, true, false) : [],
      s('turn_on'),
      () => write({ unlockEnabled: true }),
    ),
  );
}

export async function simpleLock(on: boolean) {
  if (!on) return write({ lockEnabled: false });
  await tap(ask => {
    const { f } = now();
    const words = warnings(true, false, !f.keyOnly);
    if (f.live) words.push(s('warn_away'));
    return ask(s('ask_lock'), words, s('turn_on'), () =>
      write({
        lockEnabled: true,
        ...(f.keyOnly && { keyFobLockEnabled: true }),
      }),
    );
  });
}

export const simpleKey = (on: boolean) =>
  tap(ask => {
    const { c, f } = now();
    if (on) {
      // Lock was already chosen, and the key is the only thing that can do it.
      const locks = !f.phone && c.lockEnabled === true && f.keyCanLock;
      return ask(
        s('ask_key'),
        f.live ? warnings(locks, f.unlock, false) : [],
        s('turn_on'),
        () =>
          write({
            keyFobEnabled: true,
            ...(locks && { keyFobLockEnabled: true }),
          }),
      );
    }
    // What needs the key goes off with it.
    const last = f.on && !f.phone;
    // A key left in the car holds the lock by phone back: without it the car can lock at once.
    const words = last
      ? [s('warn_last')]
      : f.phone && f.live && f.lock
      ? [...warnings(true, false, false), s('warn_away')]
      : [];
    return ask(s('ask_key_off'), words, s('turn_off'), () =>
      write({
        keyFobEnabled: false,
        keyFobLockEnabled: false,
        lockWithKeyInside: false,
        phonePriority: false,
        ...(last && { enabled: false }),
      }),
    );
  });

export const simplePhone = (phone: PhoneProfile, on: boolean) =>
  tap(ask => {
    const { status, c, f } = now();
    const list = savedPhones(status);
    const others = f.phones.filter(p => !sameAddress(p.address, phone.address));
    const last = !on && f.on && !others.length;
    const stops = last && c.keyFobEnabled !== true;
    let words: string[] = [];
    if (on) {
      // The first phone also brings the lock by phone, dead battery included.
      const arms = !f.phone && c.lockEnabled === true;
      if (f.live) words = warnings(arms, f.unlock, true);
      if (f.live && arms) words.push(s('warn_away'));
    } else if (stops) words = [s('warn_last')];
    else if (last && c.lockEnabled === true && !f.keyLocks)
      words = [s('warn_key_no_lock')];
    // This phone's priority can be all that holds the lock by key back.
    else if (last && f.live && f.lock && c.phonePriority === true)
      words = [...warnings(true, false, false), s('warn_away')];
    else if (!last && f.live && f.lock) words = [s('warn_others')];

    const save = async () => {
      // The list is replaced as a whole: it starts from the car's own, just read.
      const known = list.some(p => sameAddress(p.address, phone.address));
      if (!known && !on) return;
      const phones = known
        ? list.map(p =>
            sameAddress(p.address, phone.address) ? { ...p, enabled: on } : p,
          )
        : [
            ...list,
            { address: phone.address, name: phone.name || '', enabled: true },
          ];
      await write(
        {
          phones,
          ...(on &&
            !status.savedConfig?.deviceAddress && {
              deviceAddress: phone.address,
            }),
          ...(stops && { enabled: false }),
        },
        phone.address,
      );
    };
    return ask(
      s(on ? 'ask_phone' : 'ask_phone_off', { name: phoneLabel(phone, list) }),
      words,
      s(on ? 'turn_on' : 'turn_off'),
      save,
    );
  });

// ---- The buttons that fix something ----

/** The radio can be the last thing that holds the phones back. */
const keepBluetooth = () =>
  tap(ask => {
    const { c, f } = now();
    if (c.keepBluetoothOn === true) return;
    const words =
      f.live && f.phone && !f.unavailable
        ? warnings(f.lock, f.unlock, true)
        : [];
    if (words.length && f.lock) words.push(s('warn_away'));
    return ask(s('ask_keep_on'), words, s('keep_on'), () =>
      write({ keepBluetoothOn: true }),
    );
  });

/** Sentry's own setting: the app then stays up while parked, so it arms the car like the others. */
const keepAwake = () =>
  tap(ask => {
    const { status, f } = now();
    if (status.blockedBy !== 'di5_keep_alive_off') return;
    // Refused once the car is off, so nothing can unlock right now.
    const words = [
      ...(f.live ? warnings(f.lock, false, f.phone) : []),
      s('di5_battery'),
    ];
    return ask(s('ask_di5'), words, s('turn_on'), async () => {
      set({ error: '', saving: true });
      let problem = '';
      try {
        const r = await apiPost<{ success?: boolean; error?: string }>(
          '/api/surveillance/config',
          // The car refuses once it is off: this stop's holds are already decided.
          { di5ParkedKeepAlive: true, applyCurrentAccState: true },
        );
        if (!r?.success) problem = r?.error || s('not_saved');
      } catch (e) {
        problem = errorText(e);
      }
      await readStatus();
      if (!problem && get().status?.blockedBy === 'di5_keep_alive_off')
        problem = s('not_saved');
      set({ saving: false, error: problem });
    });
  });

const start = () =>
  tap(ask => {
    const { f } = now();
    return ask(
      s('ask_start'),
      warnings(f.lock, f.unlock, f.phone),
      s('start_yes'),
      () => write({ dryRun: false }),
    );
  });

export const FIX: Record<Exclude<Fix, 'refresh'>, () => Promise<void>> = {
  turnOn: () => simpleMaster(true),
  keepBluetooth,
  keepAwake,
  start,
};
