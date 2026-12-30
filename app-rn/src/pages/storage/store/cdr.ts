// Shared: cleaning up after the factory dashcam.
import {
  storageApi as api,
  type CdrReply,
} from '@api/endpoints/externalStorage';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import { get, cdrWanted, rt, patchCdr, type CdrState, enqueue } from './state';

/** The dashcam card just appeared: read it (after hydration; it can scan a slow card). */
export function syncCdr() {
  const s = get();
  const wanted = cdrWanted(s);
  if (wanted && !rt.cdrShown) {
    rt.cdrShown = true;
    patchCdr({ ready: false });
    if (s.hydrated) loadCdr().catch(() => {});
  } else if (!wanted) rt.cdrShown = false;
}

const limitsOf = (d: CdrReply): Partial<CdrState> => ({
  ...(typeof d.reservedSpaceMb === 'number'
    ? { reservedSpaceMb: d.reservedSpaceMb }
    : {}),
  ...(typeof d.protectedHours === 'number'
    ? { protectedHours: d.protectedHours }
    : {}),
  ...(typeof d.minFilesKeep === 'number'
    ? { minFilesKeep: d.minFilesKeep }
    : {}),
});

/** Queued write that counts only on success === true; null otherwise. */
function postOk(
  send: () => Promise<{ ok: boolean; data: CdrReply | null }>,
  onError?: (message: string) => void,
) {
  return enqueue(async () => {
    try {
      const { ok, data } = await send();
      if (ok && data?.success === true) return data;
      onError?.(data?.error ?? '');
      return null;
    } catch {
      // No answer says nothing about what the car did.
      onError?.(tr('offline.car_unreachable'));
      return null;
    }
  });
}

export function loadCdr(fromTick = false): Promise<boolean> {
  if (fromTick && rt.cdrLoading) return rt.cdrLoading;
  const p = (async () => {
    if (get().cdr.writesPending > 0) return false;
    const version = rt.cdrWriteVersion;
    try {
      const { data } = await api.cdr();
      if (
        rt.alive &&
        data?.success &&
        get().cdr.writesPending === 0 &&
        version === rt.cdrWriteVersion
      ) {
        patchCdr({
          ready: true,
          enabled: !!data.cleanupEnabled,
          ...limitsOf(data),
          info: data,
        });
        return true;
      }
    } catch {
      // Tried again with the next tick.
    }
    return false;
  })();
  rt.cdrLoading = p;
  p.finally(() => {
    if (rt.cdrLoading === p) rt.cdrLoading = null;
  }).catch(() => {});
  return p;
}

function reloadCdrIfIdle() {
  const c = get().cdr;
  if (!c.ready && c.writesPending === 0 && !c.saveQueued)
    loadCdr().catch(() => {});
}

async function flushCdr() {
  if (!get().hydrated || !get().cdr.ready) return;
  const body = rt.cdrDirty;
  rt.cdrDirty = {};
  if (!Object.keys(body).length) return;
  const version = rt.cdrWriteVersion;
  patchCdr({ writesPending: get().cdr.writesPending + 1 });
  let saved = false;
  try {
    const data = await postOk(() => api.saveCdr(body));
    if (!data) return;
    saved = true;
    if (version !== rt.cdrWriteVersion) return;
    patchCdr({
      ...(data.cleanupEnabled != null
        ? { enabled: !!data.cleanupEnabled }
        : {}),
      ...limitsOf(data),
    });
  } finally {
    const c = get().cdr;
    patchCdr({
      writesPending: c.writesPending - 1,
      ready: saved ? c.ready : false,
    });
    reloadCdrIfIdle();
  }
}

function cdrCleanupBlocked() {
  const c = get().cdr;
  return (
    !get().hydrated ||
    !c.ready ||
    !c.enabled ||
    c.cleanupPending ||
    c.writesPending > 0 ||
    c.saveQueued ||
    Object.keys(rt.cdrDirty).length > 0
  );
}

/** The clean-up switch, its limits and its button. */
export const cdrActions = {
  async toggleCdr(enabled: boolean) {
    const c = get().cdr;
    if (
      !get().hydrated ||
      !c.ready ||
      c.togglePending ||
      c.cleanupPending ||
      c.writesPending > 0 ||
      c.saveQueued
    )
      return;
    const previous = c.enabled;
    let saved = false;
    rt.cdrWriteVersion++;
    patchCdr({
      togglePending: true,
      enabled,
      writesPending: c.writesPending + 1,
    });
    try {
      let failure = '';
      const data = await postOk(
        () => api.saveCdr({ enabled }),
        message => (failure = message),
      );
      if (!data) {
        patchCdr({ enabled: previous });
        showToast(failure || tr('recording.cdr_toggle_failed'), 'error');
        return;
      }
      saved = true;
      const on = data.cleanupEnabled == null ? enabled : !!data.cleanupEnabled;
      patchCdr({ enabled: on, ...limitsOf(data) });
      showToast(
        tr(on ? 'recording.cdr_enabled' : 'recording.cdr_disabled'),
        'success',
      );
    } finally {
      const now = get().cdr;
      patchCdr({
        writesPending: now.writesPending - 1,
        togglePending: false,
        ready: saved ? now.ready : false,
      });
      reloadCdrIfIdle();
    }
  },

  /** The dashcam sliders save on their own, debounced. */
  setCdrLimit(
    key: 'reservedSpaceMb' | 'protectedHours' | 'minFilesKeep',
    value: number,
  ) {
    const c = get().cdr;
    if (
      !get().hydrated ||
      !c.ready ||
      c.cleanupPending ||
      c.togglePending ||
      c.writesPending > 0
    )
      return;
    rt.cdrDirty[key] = value;
    rt.cdrWriteVersion++;
    patchCdr({ [key]: value, saveQueued: true });
    if (rt.cdrTimer) clearTimeout(rt.cdrTimer);
    rt.cdrTimer = setTimeout(() => {
      rt.cdrTimer = null;
      patchCdr({ saveQueued: false });
      flushCdr();
    }, 200);
  },

  async cleanCdr() {
    if (cdrCleanupBlocked()) return;
    const ok = await confirmDialog({
      title: tr('recording.cdr_title'),
      body: tr('trip.cdr.delete_confirm'),
      confirmLabel: tr('recording.cdr_cleanup_now_v2'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok || cdrCleanupBlocked()) return;
    patchCdr({ cleanupPending: true });
    try {
      showToast(tr('recording.cdr_cleaning'), 'info');
      const { data } = await api.cleanCdr();
      if (data?.success) {
        showToast(
          (data.filesDeleted ?? 0) > 0
            ? tr('recording.cdr_freed', {
                size: data.freedFormatted,
                files: data.filesDeleted,
              })
            : tr('recording.cdr_no_cleanup'),
          'success',
        );
        loadCdr().catch(() => {});
      } else {
        showToast(data?.error || tr('recording.cdr_cleanup_failed'), 'error');
      }
    } catch {
      showToast(tr('recording.cdr_trigger_failed'), 'error');
    } finally {
      patchCdr({ cleanupPending: false });
    }
  },
};
