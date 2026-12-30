// Shared: Apply on the Recording settings page.
import { apiPost } from '@api/client';
import type {
  OemConfigReply,
  QualityReply,
  RecMode,
} from '@api/endpoints/recordingSettings';
import { useUiMode } from '@hooks/uiMode';
import { showToast } from '@platform/toast';
import { clone } from '@lib/values';
import { tr } from '@i18n/useT';
import {
  get,
  tabLoaded,
  toastNotLoaded,
  set,
  strengthOf,
  setConfig,
  TABS,
  TAB_FIELDS,
  type Config,
  type TabId,
  enqueue,
  rt,
  markChanged,
} from './state';
import { dashcam, loadOem } from './oem';
import { refetchQualityOptions, today } from './load';

interface Result {
  msg: string;
  kind: 'success' | 'warn' | 'error';
}

/** Off remembers the mode to come back to. */
async function postMode(mode: RecMode) {
  const m = await apiPost<{ status?: string; message?: string }>(
    '/api/recording/mode',
    { mode },
  );
  if (m?.status !== 'ok') throw new Error(m?.message || 'mode');
  const { lastMode } = get();
  const kept = await apiPost<{ success?: boolean; error?: string }>(
    '/api/settings/unified',
    {
      section: 'recording',
      data: { mode, ...(mode === 'NONE' && lastMode && { lastMode }) },
    },
  );
  if (kept?.success !== true) throw new Error(kept?.error || 'mode mirror');
}

const rememberMode = (mode?: RecMode) =>
  mode && mode !== 'NONE' && set({ lastMode: mode });

/** The new interface saves the mode at each tap. */
export async function saveMode(mode: RecMode) {
  if (!get().hydrated) return;
  if (!get().modeLoaded) return toastNotLoaded();
  rememberMode(get().config.recordingMode);
  setConfig({ recordingMode: mode });
  rt.modeWrites++;
  rt.modeWriteVersion++;
  try {
    await enqueue(() => postMode(mode));
    set(s => ({ saved: s.saved && { ...s.saved, recordingMode: mode } }));
  } catch {
    // A newer tap keeps its own pick.
    const { config, saved } = get();
    if (config.recordingMode === mode && saved)
      setConfig({ recordingMode: saved.recordingMode });
    showToast(tr('recording.save_settings_failed'), 'error');
  } finally {
    rt.modeWrites--;
    markChanged();
  }
}

/** Back on: the mode used before it was switched off, else while driving. */
export function setDashcam(on: boolean) {
  const last = get().lastMode;
  return saveMode(!on ? 'NONE' : last && last !== 'NONE' ? last : 'DRIVE_MODE');
}

const onePage = () => useUiMode.getState().newInterface;

export async function applyNow() {
  if (!onePage()) {
    const done = await saveTab(get().activeTab);
    if (done) showToast(done.msg, done.kind);
    return;
  }
  // Quality last: a changed recording engine restarts the camera service.
  const { dirty } = get();
  let last: Result | null = null;
  let failed = false;
  for (const tab of (['capture', 'oem', 'quality'] as const).filter(
    x => dirty[x],
  )) {
    const done = await saveTab(tab);
    if (done) last = done;
    else failed = true;
  }
  // One message for the whole page; a group that failed has shown its own.
  if (last && !(failed && last.kind === 'success'))
    showToast(last.msg, last.kind);
}

/** null when it failed, which it has said. */
async function saveTab(tab: TabId): Promise<Result | null> {
  if (!tabLoaded(tab)) {
    toastNotLoaded();
    return null;
  }
  const savedBefore = get().saved ? clone(get().saved) : null;
  const c = get().config;
  set({ saving: true });
  try {
    let rejected: string[] = [];
    let engineRestarting = false;
    const prevFps = savedBefore ? savedBefore.cameraFps : 15;
    if (tab === 'quality') {
      const q = await apiPost<QualityReply>('/api/settings/quality', {
        recordingQuality: c.recordingQuality,
        recordingCodec: c.recordingCodec,
        cameraFps: c.cameraFps,
        segmentDurationMinutes: c.segmentDurationMinutes,
      });
      if (!q || q.success !== true) throw new Error(q?.error || 'quality');
      if (q.rejected && q.rejected.length)
        rejected = q.rejected.map(r => r.field);
      // The unified mirror; rectifyStrength rides along as the durable write of the live slider.
      const data: Record<string, unknown> = {
        rectifyStrength: strengthOf(c.rectifyStrength),
        outputWidth: c.outputWidth,
      };
      if (!rejected.includes('recordingCodec')) data.codec = c.recordingCodec;
      if (!rejected.includes('recordingQuality')) {
        data.quality = c.recordingQuality;
        data.recordingQuality = c.recordingQuality;
      }
      const u = await apiPost<{ success?: boolean; error?: string }>(
        '/api/settings/unified',
        {
          section: 'recording',
          data,
        },
      );
      if (!u || u.success !== true) throw new Error(u?.error || 'unified');
      // Last, because a changed engine restarts the camera service.
      if (
        c.recordingEngine &&
        savedBefore &&
        c.recordingEngine !== savedBefore.recordingEngine
      ) {
        const e = await apiPost<{
          success?: boolean;
          error?: string;
          restarting?: boolean;
        }>('/api/surveillance/config', { recordingEngine: c.recordingEngine });
        if (e?.success !== true) throw new Error(e?.error || 'engine');
        engineRestarting = e.restarting === true;
      }
    } else if (tab === 'capture') {
      // On one page each tap saves the mode already: sending it again could undo a change made elsewhere.
      const before = savedBefore?.recordingMode;
      if (!onePage() || c.recordingMode !== before) {
        rememberMode(before);
        await postMode(c.recordingMode);
      }
      const p = await apiPost<{ success?: boolean; error?: string }>(
        '/api/settings/unified',
        {
          section: 'proximityGuard',
          data: c.proximityGuard,
        },
      );
      if (!p || p.success !== true)
        throw new Error(p?.error || 'proximity guard');
    } else {
      const mode = c.oemRecordingMode || 'off';
      const body: Record<string, unknown> = { recordingMode: mode };
      // Frame-rate fields only when changed, so an untouched stored value is never rewritten.
      const fpsLoaded = get().oem.fpsLoaded;
      const sc = savedBefore;
      if (
        fpsLoaded &&
        sc &&
        (c.oemFpsMode !== sc.oemFpsMode || c.oemFps !== sc.oemFps)
      ) {
        body.fpsMode = c.oemFpsMode;
        if (c.oemFpsMode !== 'follow') body.fps = c.oemFps;
      }
      if (fpsLoaded && sc && c.oemProximityIdle !== sc.oemProximityIdle)
        body.proximityIdleThrottle = !!c.oemProximityIdle;
      let err: unknown = null;
      try {
        const o = await apiPost<OemConfigReply>(
          '/api/oem-dashcam/config',
          body,
        );
        if (!o || o.success !== true) throw new Error(o?.error || 'oem');
      } catch (e) {
        err = e;
      }
      // A rejected pick is dropped so no later load keeps showing it.
      if (err && sc)
        setConfig({
          oemRecordingMode: sc.oemRecordingMode,
          oemFpsMode: sc.oemFpsMode,
          oemFps: sc.oemFps,
          oemProximityIdle: sc.oemProximityIdle,
        });
      if (!err && mode !== 'off') dashcam.settle();
      else await loadOem(true);
      if (err) throw err;
    }

    // Only this tab was posted; the other tabs keep their baseline and stay pending.
    const now = get();
    const saved = clone(now.config);
    // A mode tapped during this save is not saved yet.
    if (tab === 'capture') saved.recordingMode = c.recordingMode;
    if (now.saved) {
      const before = now.saved;
      TABS.forEach(other => {
        if (other === tab) return;
        TAB_FIELDS[other].forEach(k =>
          Object.assign(saved, { [k]: clone(before[k]) }),
        );
      });
    }
    if (tab === 'quality' && savedBefore)
      rejected.forEach(f => {
        if (f in savedBefore)
          Object.assign(saved, { [f]: savedBefore[f as keyof Config] });
      });
    set({ saved, lastConfigTimestamp: Date.now() });
    markChanged();
    if (tab === 'quality') refetchQualityOptions();
    setTimeout(today.load, 1000);

    let msg: string;
    let kind: 'success' | 'warn' | 'error' = 'success';
    if (tab === 'quality' && rejected.length) {
      const fields = rejected.join(', ');
      if (rejected.length >= 4) {
        msg = tr('recording.values_rejected_all', { fields });
        kind = 'error';
      } else {
        msg = tr('recording.kept_old_values', {
          applied: tr('recording.settings_applied'),
          fields,
        });
        kind = 'warn';
      }
    } else {
      msg = tr('recording.settings_applied');
      if (tab === 'quality' && c.recordingCodec === 'H265')
        msg += ` - ${tr('recording.h265_next_recording')}`;
      if (tab === 'quality' && c.cameraFps !== prevFps)
        msg += ` - ${tr('recording.fps_next_acc_on')}`;
      if (engineRestarting)
        msg += ` - ${tr('recording.recording_engine_restarting')}`;
    }
    return { msg, kind };
  } catch {
    showToast(tr('recording.save_settings_failed'), 'error');
    return null;
  } finally {
    set({ saving: false });
    markChanged();
  }
}
