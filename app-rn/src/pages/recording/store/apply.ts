// Shared: Apply on the Recording settings page.
import { apiPost } from '@api/client';
import type {
  OemConfigReply,
  QualityReply,
} from '@api/endpoints/recordingSettings';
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
  markChanged,
} from './state';
import { dashcam, loadOem } from './oem';
import { refetchQualityOptions, today } from './load';

export async function applyNow() {
  const tab = get().activeTab;
  if (!tabLoaded(tab)) {
    toastNotLoaded();
    return;
  }
  const savedBefore = get().saved ? clone(get().saved) : null;
  const c = get().config;
  set({ saving: true });
  try {
    let rejected: string[] = [];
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
    } else if (tab === 'capture') {
      const m = await apiPost<{ status?: string; message?: string }>(
        '/api/recording/mode',
        {
          mode: c.recordingMode,
        },
      );
      if (!m || m.status !== 'ok') throw new Error(m?.message || 'mode');
      const mm = await apiPost<{ success?: boolean; error?: string }>(
        '/api/settings/unified',
        {
          section: 'recording',
          data: { mode: c.recordingMode },
        },
      );
      if (!mm || mm.success !== true)
        throw new Error(mm?.error || 'mode mirror');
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
    }
    showToast(msg, kind);
  } catch {
    showToast(tr('recording.save_settings_failed'), 'error');
  } finally {
    set({ saving: false });
    markChanged();
  }
}
