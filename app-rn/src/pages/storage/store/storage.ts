// Shared: what the Storage page can do. It reads its state with useStorage(selector).
import type { StorageType } from '@api/endpoints/externalStorage';
import { storageApi } from '@api/endpoints/externalStorage';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { showToast } from '@platform/toast';
import { tr } from '@i18n/useT';
import {
  type Section,
  rt,
  set,
  initial,
  cdrWanted,
  get,
  usbOffTitle,
  FIELDS,
  maxFor,
  type Picks,
  enqueue,
  patchSd,
  sectionLoaded,
  revert,
  SECTIONS,
} from './state';
import {
  loadStats,
  loadSettings,
  loadTrips,
  loadKeepUsbPower,
  tick,
} from './read';
import { loadCdr, syncCdr, cdrActions } from './cdr';
import { resumeSdFormat, formatSd } from './sdFormat';
import { applyNow } from './apply';
import { checkSdFormat } from './sdCheck';
import { recoverTrips } from './recoverTrips';
import { askLower, lowersLimit } from './simple';

const lastFiniteMb: Partial<Record<Section, number>> = {};

export const storage = {
  async start() {
    rt.alive = true;
    set(initial());
    rt.sdCheckedKey = null;
    rt.sdSeq++;
    rt.cdrShown = false;
    rt.indexDown = false;
    rt.statsSkip = 0;
    rt.warmingAttempt = 0;
    loadStats().catch(() => {});
    let results: boolean[];
    try {
      results = await Promise.all([
        loadSettings(),
        loadTrips(),
        loadKeepUsbPower(),
      ]);
    } catch {
      return; // signed out: the shell shows sign-in
    }
    if (!rt.alive) return;
    set({ hydrated: true });
    if (!results[0] || !results[1])
      showToast(tr('errors.load_failed'), 'error');
    if (cdrWanted(get())) {
      rt.cdrShown = true;
      loadCdr().catch(() => {});
    }
    resumeSdFormat();
  },

  stop() {
    rt.alive = false;
    if (rt.warmingTimer) clearTimeout(rt.warmingTimer);
    if (rt.sdPollTimer) clearTimeout(rt.sdPollTimer);
    if (rt.cdrTimer) clearTimeout(rt.cdrTimer);
    rt.warmingTimer = rt.sdPollTimer = rt.cdrTimer = null;
    rt.cdrDirty = {};
  },

  /** Every 10 seconds while the page is on screen. */
  tick,
  loadKeepUsbPower,

  // ---- Staged edits ----

  setType(section: Section, type: StorageType) {
    const s = get();
    if (!editable(section)) return;
    if (type === 'SD_CARD' && !s.volumes.sdCardAvailable) {
      showToast(tr('recording.sd_card_unavailable'), 'error');
      return;
    }
    if (type === 'USB' && !s.volumes.usbAvailable) {
      showToast(tr('recording.usb_unavailable'), 'error');
      return;
    }
    if (section === 'surveillance' && type !== 'INTERNAL' && usbOffTitle(s)) {
      showToast(usbOffTitle(s)!, 'warn');
      return;
    }
    const [typeKey, limitKey] = FIELDS[section];
    const max = maxFor(s, section, type);
    const limit = s.config[limitKey] as number;
    set({
      config: {
        ...s.config,
        [typeKey]: type,
        [limitKey]: limit > max ? max : limit,
      } as Picks,
    });
    syncCdr();
  },

  setNoLimit(section: Section, enabled: boolean) {
    if (!editable(section)) return;
    const s = get();
    const [typeKey, key] = FIELDS[section];
    const previous = s.config[key] as number;
    const ceiling = maxFor(s, section, s.config[typeKey] as StorageType);
    // Turning No Limit off never shrinks the cap: back to the last finite value, else the maximum.
    if (enabled && previous > 0) lastFiniteMb[section] = previous;
    const restore = lastFiniteMb[section] || ceiling;
    set({
      config: {
        ...s.config,
        [key]: enabled ? 0 : Math.max(100, Math.min(restore, ceiling)),
      },
    });
  },

  setLimit(section: Section, value: number) {
    if (!editable(section)) return;
    set(s => ({ config: { ...s.config, [FIELDS[section][1]]: value } }));
  },

  async apply() {
    if (useUiMode.getState().newInterface && lowersLimit(get())) {
      if (!(await askLower())) {
        // The card with the edit may be hidden by now, and then nothing else could undo it.
        if (isSimple(useUiMode.getState())) SECTIONS.forEach(revert);
        return;
      }
    }
    return enqueue(applyNow);
  },

  async setSdRestart(on: boolean) {
    const show = (change: object) =>
      set(s => ({ sdRestart: { ...s.sdRestart, ...change } }));
    show({ on, pending: true });
    const data = await enqueue(() =>
      storageApi
        .saveSettings({ sdStuckRestart: on })
        .then(r => (r.ok && r.data?.success ? r.data : null))
        .catch(() => null),
    );
    show({ on: data ? !!data.sdStuckRestart : !on, pending: false });
    if (!data) showToast(tr('storage.sd_restart_failed'), 'error');
    // A read from before the change must not undo it.
    loadSettings().catch(() => {});
  },

  ...cdrActions,

  // ---- SD card format ----

  setStopDvr(stopDvr: boolean) {
    patchSd({ stopDvr });
  },

  retrySdFormat() {
    const sd = get().sd;
    if (sd.polling || sd.checking) return;
    checkSdFormat();
  },

  formatSd,

  // ---- Trip recovery ----

  recoverTrips,
};

function editable(section: Section) {
  const s = get();
  return (
    s.hydrated && sectionLoaded(s, section) && !s.applying && !s.simpleBusy
  );
}
