// Shared: Storage in the new interface (storage.js renderSimple): one state line, two choices and one switch, saved at
// each tap. All of it reads what the car confirmed, never the picks that wait for Apply.
import {
  storageApi as api,
  type StorageType,
} from '@api/endpoints/externalStorage';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import { fmtMb, formatSize } from '@lib/storageFormat';
import { showToast } from '@platform/toast';
import { cdrActions, loadCdr } from './cdr';
import { loadKeepUsbPower, loadSettings, loadStats, loadTrips } from './read';
import {
  cdrWanted,
  commit,
  enqueue,
  get,
  isDirty,
  maxFor,
  rt,
  set,
  type Picks,
  type StorageState,
} from './state';

const MB = 1024 * 1024;
const t = (key: string, vars?: Record<string, unknown>) =>
  tr(`storage.simple_${key}`, vars ?? {});
const SUFFIX = { INTERNAL: 'car', SD_CARD: 'sd', USB: 'usb' };
/** Whole sentences per place, so each language can decline it. */
const placeText = (key: string, type: StorageType) =>
  t(`${key}_${SUFFIX[type]}`);

/** Where new videos go, and whether the parked USB power keeps Sentry off the card. */
export function placesOf(s: StorageState) {
  const { recordingsStorageType: rec = 'INTERNAL' } = s.saved;
  const { surveillanceStorageType: surv = 'INTERNAL' } = s.saved;
  const recNow = s.recInfo.activeType ?? rec;
  const survNow = s.survInfo.activeType ?? surv;
  const blocked = !s.keepUsbPowerOnAccOff;
  return {
    rec,
    surv,
    recNow,
    survNow,
    blocked,
    // Sentry can only save in the car then, whatever is set: the recordings' place is the choice.
    choice: rec === surv || (blocked && rec !== 'INTERNAL') ? rec : null,
    recLost: rec !== 'INTERNAL' && recNow === 'INTERNAL',
    survLost: surv !== 'INTERNAL' && survNow === 'INTERNAL',
  };
}

export function volumeOf({ volumes: v }: StorageState, type: StorageType) {
  if (type === 'SD_CARD')
    return {
      there: v.sdCardAvailable,
      free: v.sdCardFreeSpace,
      total: v.sdCardTotalSpace,
    };
  if (type === 'USB')
    return {
      there: v.usbAvailable,
      free: v.usbFreeSpace,
      total: v.usbTotalSpace,
    };
  return {
    there: true,
    free: v.internalFreeSpace,
    total: v.internalTotalSpace,
  };
}

/** Nothing can be saved there: the place is full and so is the car, where videos would go instead. */
function isFull(s: StorageState, type: StorageType) {
  const car = volumeOf(s, 'INTERNAL');
  const at = volumeOf(s, type);
  return (
    car.total > 0 &&
    car.free < 512 * MB &&
    (type === 'INTERNAL' || (at.total > 0 && at.free < 200 * MB))
  );
}

interface Now {
  title: string;
  text?: string;
  ok?: boolean;
  fault?: boolean;
  /** What stops it, and what its button does. */
  strip?: string;
  fix?: 'retry' | 'sentry';
}

/** The first that applies. */
export function nowOf(s: StorageState): Now {
  if (s.sd.polling) return { title: t('formatting') };
  if (!s.loaded.settings)
    return s.settingsFailed
      ? {
          title: t('unreachable'),
          text: s.settingsError,
          fault: true,
          strip: t('nothing_changed'),
          fix: 'retry',
        }
      : { title: t('checking') };
  const p = placesOf(s);
  // "videos", "drive recordings" or "Sentry videos", whichever is concerned.
  const who = (rec: boolean, surv: boolean) =>
    rec && surv ? 'all' : rec ? 'rec' : 'surv';
  const lost = p.recLost ? p.rec : p.survLost && !p.blocked ? p.surv : null;
  if (lost) {
    const both = who(p.recLost, p.survLost);
    return {
      title:
        both === 'all' && p.rec !== p.surv
          ? t('missing_both')
          : placeText(
              volumeOf(s, lost).there ? 'cannot_save' : 'missing',
              lost,
            ),
      text: t(`${isFull(s, 'INTERNAL') ? 'not_saved' : 'in_car'}_${both}`),
      fault: true,
    };
  }
  const recFull = isFull(s, p.recNow);
  const survFull = isFull(s, p.survNow);
  if (recFull || survFull)
    return {
      title: placeText('full', recFull ? p.recNow : p.survNow),
      text: t(`not_saved_${who(recFull, survFull)}`),
      fault: true,
    };
  if (!s.usbPowerKnown && p.surv !== 'INTERNAL')
    return { title: t('checking') };
  if (p.blocked && p.rec !== 'INTERNAL' && s.sentryParks)
    return {
      title: t('parked'),
      text: placeText('drives', p.rec),
      strip: t('setting_off', {
        name: tr(
          s.wakeOnly
            ? 'surveillance.keep_usb_wake_name'
            : 'surveillance.keep_usb_power',
        ),
      }),
      fix: 'sentry',
    };
  // Without that power, a parked Sentry saves in the car whatever is chosen.
  const sentry =
    p.blocked && s.sentryParks
      ? 'INTERNAL'
      : p.blocked && p.choice
      ? p.rec
      : p.surv;
  if (p.rec !== sentry)
    return {
      title: t('two_places'),
      text: t('two_places_text', {
        sentry: placeText('name', sentry),
        recordings: placeText('name', p.rec),
      }),
    };
  const { free, total } = volumeOf(s, p.rec);
  return {
    title: placeText('new', p.rec),
    text:
      total > 0 ? tr('recording.size_free', { size: formatSize(free) }) : '',
    ok: true,
  };
}

/** Bytes the videos can take in the car: what is free, and what they hold there already. */
const carRoom = (s: StorageState) =>
  Object.values(s.stats?.byVolume?.INTERNAL ?? {}).reduce(
    (sum, bytes) => sum + bytes,
    s.volumes.internalFreeSpace,
  );

/**
 * Sizes that follow the card in the slot: a quarter, half, or Full (0: the oldest go when it is nearly full). The
 * car's own storage also holds the apps: smaller shares, only what fits, and no Full to pick.
 */
export function sizesOf(s: StorageState, type: StorageType): number[] {
  const car = type === 'INTERNAL';
  const { total } = volumeOf(s, type);
  const room = car ? carRoom(s) : Infinity;
  const all: number[] = [];
  for (const share of car ? [8, 4] : [4, 2]) {
    const gb = Math.round(total / share / 1e9);
    // Half for Sentry, half for the drive recordings; the car counts a limit in MiB.
    if (gb >= 1 && gb * 1000 * MB <= room && !all.includes(gb * 500))
      all.push(gb * 500);
  }
  const { recordingsLimitMb, surveillanceLimitMb } = s.saved;
  if (
    all.length &&
    (!car || (recordingsLimitMb === 0 && surveillanceLimitMb === 0))
  )
    all.push(0);
  return all;
}

export const sizeName = (mb: number) => (mb ? fmtMb(mb * 2) : t('full'));

/** What Simple has no control for and differs from a fresh install, by the `mark` of its row. */
export function changedOf(s: StorageState): string[] {
  if (!s.loaded.settings || !s.loaded.trips) return [];
  const c = s.saved;
  const cam = cdrWanted(s) && s.cdr.ready;
  // One size for both can't show these.
  const apart = c.recordingsStorageType !== c.surveillanceStorageType;
  const checks: [string, boolean][] = [
    ['tripsType', c.tripsStorageType !== 'INTERNAL'],
    ['tripsLimit', c.tripsLimitMb !== 500],
    ['protectedHours', cam && s.cdr.protectedHours !== 24],
    ['minFilesKeep', cam && s.cdr.minFilesKeep !== 10],
    ['recordingsLimit', apart && c.recordingsLimitMb !== 500],
    ['surveillanceLimit', apart && c.surveillanceLimitMb !== 500],
    ['sdRestart', s.sdRestart.on && !s.sdRestart.pending],
  ];
  return checks.filter(([, on]) => on).map(([mark]) => mark);
}

/** What a question is about: the places and limits, and the storage in the slot. */
function facts() {
  const s = get();
  const { recordingsStorageType, surveillanceStorageType } = s.saved;
  const { recordingsLimitMb, surveillanceLimitMb } = s.saved;
  return JSON.stringify([
    recordingsStorageType,
    surveillanceStorageType,
    recordingsLimitMb,
    surveillanceLimitMb,
    ...(['INTERNAL', 'SD_CARD', 'USB'] as const).map(type => {
      const { there, total } = volumeOf(s, type);
      return [there, total, maxFor(s, 'recordings', type)];
    }),
  ]);
}

async function send(body: Partial<Picks>) {
  set({ applying: true });
  rt.applyVersion++;
  try {
    const { ok, data } = await api.saveSettings(body).catch(() => {
      throw new Error(tr('offline.car_unreachable'));
    });
    if (!ok || !data?.success)
      throw new Error(data?.error || tr('errors.generic'));
    // The reply is what the car kept: right even if the next read fails.
    const s = get();
    set({
      config: {
        ...s.config,
        recordingsStorageType:
          data.recordingsStorageType ?? s.config.recordingsStorageType,
        surveillanceStorageType:
          data.surveillanceStorageType ?? s.config.surveillanceStorageType,
        recordingsLimitMb: data.recordingsLimitMb ?? s.config.recordingsLimitMb,
        surveillanceLimitMb:
          data.surveillanceLimitMb ?? s.config.surveillanceLimitMb,
      },
      recInfo: {
        ...s.recInfo,
        activeType: data.recordingsStorageTypeActive ?? s.recInfo.activeType,
      },
      survInfo: {
        ...s.survInfo,
        activeType: data.surveillanceStorageTypeActive ?? s.survInfo.activeType,
      },
    });
    commit('recordings');
    commit('surveillance');
  } finally {
    set({ applying: false });
  }
}

/**
 * One change at a time, decided on what the car holds now: a fresh read, then `plan` returns what to send (null:
 * nothing, or cancelled), then a new read shows what was really saved.
 */
async function write(plan: () => Promise<Partial<Picks> | null>) {
  const s = get();
  if (
    s.simpleBusy ||
    s.applying ||
    s.sd.polling ||
    !s.hydrated ||
    !s.loaded.settings
  )
    return;
  if (isDirty(s, 'surveillance') || isDirty(s, 'recordings')) {
    showToast(t('apply_first'), 'warn');
    return;
  }
  set({ simpleBusy: true });
  try {
    if (!(await loadSettings())) throw new Error(t('not_checked'));
    const before = facts();
    const body = await plan();
    if (!body) return;
    // The question may have stood for a while: the answer counts only for what it was about.
    if (!(await loadSettings())) throw new Error(t('not_checked'));
    if (facts() !== before) throw new Error(t('pick_again'));
    await enqueue(() => send(body));
    showToast(tr('recording.settings_applied'), 'success');
  } catch (e) {
    showToast((e as Error).message || tr('errors.generic'), 'error');
  } finally {
    await loadSettings();
    set({ simpleBusy: false });
    if (cdrWanted(get())) loadCdr().catch(() => {});
    setTimeout(() => rt.alive && loadStats().catch(() => {}), 1000);
  }
}

const ask = (
  title: string,
  parts: string[],
  confirmLabel: string,
  danger: boolean,
) =>
  confirmDialog({
    title,
    body: parts.join(' '),
    confirmLabel,
    cancelLabel: tr('common.cancel'),
    danger,
  });

async function planPlace(type: StorageType): Promise<Partial<Picks> | null> {
  if (type !== 'INTERNAL') {
    if (!(await loadKeepUsbPower())) throw new Error(t('not_checked'));
    // Its size decides the limits: a card that doesn't give one can't be judged.
    const at = volumeOf(get(), type);
    if (!at.there || !(at.total > 0))
      throw new Error(
        tr(
          type === 'SD_CARD'
            ? 'recording.sd_card_unavailable'
            : 'recording.usb_unavailable',
        ),
      );
  }
  const s = get();
  const p = placesOf(s);
  const { recordingsLimitMb: recMb = 0, surveillanceLimitMb: survMb = 0 } =
    s.saved;
  const recMoves = p.rec !== type;
  const survMoves = p.surv !== type && !(p.blocked && type !== 'INTERNAL');
  if (!recMoves && !survMoves) return null;
  // The car lowers a limit the new place can't hold, for good, and the oldest go everywhere.
  const max = maxFor(s, 'recordings', type);
  const less = (recMoves && recMb > max) || (survMoves && survMb > max);
  const parts = [
    t(less ? 'ask_less_room' : type === 'SD_CARD' ? 'ask_to_sd' : 'ask_stay'),
  ];
  // Each limit is checked against the whole car: together they can still fill it.
  if (
    type === 'INTERNAL' &&
    (!recMb || !survMb || (recMb + survMb) * MB > carRoom(s))
  )
    parts.push(t('ask_fills_car'));
  if (!survMoves && p.surv !== type && s.sentryParks)
    parts.push(t('ask_sentry_stays'));
  let cam = false;
  if (type === 'SD_CARD') {
    const { ok, data } = await api
      .cdr()
      .catch(() => ({ ok: false, data: null }));
    if (!ok || !data?.success) throw new Error(t('not_checked'));
    cam = !!data.sdTurnsCleanupOn;
    if (cam) {
      parts.push(t('ask_cam'));
      if (data.protectedHours)
        parts.push(t('cam_ask_kept', { hours: data.protectedHours }));
    }
  }
  const yes = await ask(
    placeText('ask', type),
    parts,
    placeText('use', type),
    less || cam,
  );
  if (!yes) return null;
  // One request: a lower limit goes with the place, so the car asks for its confirmation once, before anything changes.
  return {
    ...(recMoves && {
      recordingsStorageType: type,
      ...(recMb > max && { recordingsLimitMb: max }),
    }),
    ...(survMoves && {
      surveillanceStorageType: type,
      ...(survMb > max && { surveillanceLimitMb: max }),
    }),
  };
}

const cap = (mb = 0) => mb || Infinity;

async function planSize(mb: number): Promise<Partial<Picks> | null> {
  const s = get();
  const p = placesOf(s);
  // Another card, or another place, since the tap: the sizes on screen are not the ones it holds.
  if (p.rec !== p.surv || !sizesOf(s, p.rec).includes(mb))
    throw new Error(t('pick_again'));
  const { recordingsLimitMb, surveillanceLimitMb } = s.saved;
  if (mb === recordingsLimitMb && mb === surveillanceLimitMb) return null;
  const lower =
    cap(mb) < cap(recordingsLimitMb) || cap(mb) < cap(surveillanceLimitMb);
  if (
    lower &&
    !(await ask(
      t('less_title'),
      [t('less_text', { size: fmtMb(mb) })],
      t('less_ok'),
      true,
    ))
  )
    return null;
  return { recordingsLimitMb: mb, surveillanceLimitMb: mb };
}

/** Turning it on deletes files, so this one asks first. */
async function askCam() {
  set({ simpleBusy: true });
  try {
    // What gets deleted depends on these: never from an old read.
    if (!(await loadCdr())) {
      showToast(t('not_checked'), 'error');
      return false;
    }
    const { reservedSpaceMb, protectedHours } = get().cdr;
    const parts = [t('cam_ask', { size: fmtMb(reservedSpaceMb) })];
    if (protectedHours > 0)
      parts.push(t('cam_ask_kept', { hours: protectedHours }));
    return await ask(t('cam_title'), parts, t('cam_ok'), true);
  } finally {
    set({ simpleBusy: false });
  }
}

export const simple = {
  place: (type: StorageType) => write(() => planPlace(type)),
  size: (mb: number) => write(() => planSize(mb)),

  async cam(on: boolean) {
    if (get().simpleBusy || (on && !(await askCam()))) return;
    if (get().cdr.enabled !== on) await cdrActions.toggleCdr(on);
  },

  retry() {
    set({ settingsFailed: false, settingsError: '' });
    for (const read of [loadTrips, loadKeepUsbPower, loadStats, loadSettings])
      read().catch(() => {});
  },
};

/** In the new interface a lower limit is asked about first: it deletes the oldest files. */
export function lowersLimit(s: StorageState) {
  return (
    [
      ['surveillance', 'surveillanceLimitMb'],
      ['recordings', 'recordingsLimitMb'],
      ['trips', 'tripsLimitMb'],
    ] as const
  ).some(
    ([section, key]) =>
      isDirty(s, section) && cap(s.config[key]) < cap(s.saved[key]),
  );
}

export const askLower = () =>
  ask(t('less_title'), [t('less_apply')], t('less_ok'), true);
