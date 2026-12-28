// Shared: the dashcam's own recording settings.
import {
  recordingApi as api,
  type OemConfigReply,
} from '@api/endpoints/recordingSettings';
import { followOem, oemMode } from '@features/dashcam/oemDashcam';
import { tr } from '@i18n/useT';
import { get, set, merge, markChanged, rt } from './state';

/** The DVR frame-rate fields; an unsaved pick survives a reload. */
function hydrateOemFps(d: OemConfigReply | null, force: boolean) {
  if (!d || (d.fpsMode !== 'follow' && d.fpsMode !== 'fixed')) return;
  const s = get();
  const server = {
    oemFpsMode: d.fpsMode,
    oemFps: typeof d.fps === 'number' ? d.fps : 30,
    oemProximityIdle: !!d.proximityIdleThrottle,
  };
  const config = { ...s.config };
  const saved = s.saved ? { ...s.saved } : null;
  let pending = false;
  (Object.keys(server) as (keyof typeof server)[]).forEach(k => {
    const keep =
      !force && !!s.saved && s.oem.fpsLoaded && s.config[k] !== s.saved[k];
    if (saved) Object.assign(saved, { [k]: server[k] });
    if (keep) pending = true;
    else Object.assign(config, { [k]: server[k] });
  });
  set({ config, saved });
  merge('oem', {
    fpsLoaded: true,
    followN: typeof d.followEncodeFps === 'number' ? d.followEncodeFps : null,
    followP:
      typeof d.followEncodeFpsParked === 'number'
        ? d.followEncodeFpsParked
        : null,
  });
  if (pending) markChanged();
}

export const dashcam = followOem('recording', {
  alive: () => rt.alive,
  load: () => loadOem(),
});

/** Only the newest load writes (token), so overlapping refreshes can't race. */
export async function loadOem(force = false) {
  const token = ++rt.oemLoadToken;
  merge('oem', { hydrating: true });
  try {
    const q = await api.quality();
    if (rt.oemLoadToken !== token || !q) return;
    const o = q.oemDashcam;
    const idUnset =
      !o ||
      typeof o.oemDashcamCameraId !== 'number' ||
      o.oemDashcamCameraId < 0;
    merge('oem', { idUnset });
    if (idUnset) return;
    const wv = rt.telemetryWriteVersion;
    const [d, tel] = await Promise.all([api.oemConfig(), api.telemetry()]);
    if (rt.oemLoadToken !== token) return;
    const s = get();
    const server = oemMode(d?.recordingMode);
    let mode = server;
    if (
      !force &&
      s.saved &&
      s.config.oemRecordingMode !== s.saved.oemRecordingMode
    ) {
      // An unsaved pick survives the reload.
      set({ saved: { ...s.saved, oemRecordingMode: server } });
      mode = s.config.oemRecordingMode;
      markChanged();
    } else {
      set({
        config: { ...s.config, oemRecordingMode: server },
        saved: s.saved ? { ...s.saved, oemRecordingMode: server } : null,
      });
    }
    hydrateOemFps(d, force);
    if (wv === rt.telemetryWriteVersion && tel)
      merge('telemetry', {
        oemEnabled: !!tel.oemDashcamEnabled,
        ...(tel.fieldCatalog ? { catalog: tel.fieldCatalog } : {}),
        ...(tel.fields && rt.telemetryInFlight === 0
          ? { fields: tel.fields }
          : {}),
      });
    merge('oem', dashcam.status(mode, d || {}));
  } catch {
    // Keep the last real status through transient failures.
    if (rt.oemLoadToken === token && !get().oem.ever)
      merge('oem', {
        badge: { state: 'inactive', text: tr('oem_dashcam.status_idle') },
      });
  } finally {
    merge('oem', { hydrating: false });
  }
}
