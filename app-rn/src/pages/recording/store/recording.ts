// Shared: what the Recording settings page can do. It reads its state with useRecording(selector).
import type {
  Codec,
  OemMode,
  ProximityGuard,
  RecMode,
  Tier,
} from '@api/endpoints/recordingSettings';
import { clone } from '@lib/values';
import { clipMinutes } from '@features/dashcam/quality';
import {
  rt,
  set,
  initial,
  markChanged,
  hasUnsaved,
  type TabId,
  enqueue,
  setConfig,
  get,
  strengthOf,
  post,
} from './state';
import {
  loadConfig,
  today,
  reloadConfig,
  refreshCodecAvailability,
  pollStatus,
  loadEngine,
} from './load';
import {
  loadTelemetry,
  loadAudio,
  loadGeocoding,
  loadNativeDvr,
  loadLayout,
  liveActions,
} from './live';
import { loadOem, dashcam } from './oem';
import { applyNow, saveMode, setDashcam } from './apply';

export const recording = {
  /** Called by each screen that shows the page; the first one loads and starts polling. */
  async start() {
    rt.users++;
    if (rt.users > 1) return;
    rt.alive = true;
    set(initial());
    await loadConfig(false);
    await Promise.all([
      today.load(),
      loadTelemetry(),
      loadAudio(),
      loadGeocoding(),
      loadNativeDvr(),
      loadOem(),
      loadLayout(),
      loadEngine(),
    ]);
    if (!rt.alive) return;
    set(s => ({ saved: clone(s.config), hydrated: true }));
    markChanged();
  },

  /** Every 10 seconds while the page is on screen. */
  refresh() {
    reloadConfig();
    if (hasUnsaved()) refreshCodecAvailability();
    today.tick();
  },
  pollStatus,

  stop() {
    rt.users = Math.max(0, rt.users - 1);
    if (rt.users > 0) return;
    rt.alive = false;
    today.stop();
    dashcam.stop();
  },

  setTab(tab: TabId) {
    set({ activeTab: tab });
    markChanged();
    if (tab === 'oem') {
      loadOem();
      loadNativeDvr();
    }
  },

  apply: () => enqueue(applyNow),

  // Capture tab
  setMode(recordingMode: RecMode) {
    setConfig({ recordingMode });
    markChanged();
  },
  saveMode,
  setDashcam,
  setGuard(p: Partial<ProximityGuard>) {
    setConfig({ proximityGuard: { ...get().config.proximityGuard, ...p } });
    markChanged();
  },

  // Quality tab
  setQuality(
    change:
      | { tier: Tier }
      | { codec: Codec }
      | { fps: number }
      | { clip: number }
      | { width: number }
      | { engine: 'gpu' | 'cpu' },
  ) {
    if ('tier' in change) setConfig({ recordingQuality: change.tier });
    else if ('codec' in change) setConfig({ recordingCodec: change.codec });
    else if ('fps' in change) setConfig({ cameraFps: change.fps });
    else if ('width' in change) setConfig({ outputWidth: change.width });
    else if ('engine' in change) setConfig({ recordingEngine: change.engine });
    else setConfig({ segmentDurationMinutes: clipMinutes(change.clip) });
    markChanged();
  },
  /** Marks Quality unsaved and also pushes the value live (debounced) so the recorder follows the drag. */
  setRectify(value: number) {
    const v = strengthOf(value);
    setConfig({ rectifyStrength: v });
    markChanged();
    if (get().config.rectifyStrength !== v) return; // put back: the settings never arrived
    if (rt.rectifyDebounce) clearTimeout(rt.rectifyDebounce);
    rt.rectifyDebounce = setTimeout(() => {
      post('/api/settings/unified', {
        section: 'recording',
        data: { rectifyStrength: v },
      });
    }, 200);
  },
  ...liveActions,

  // Dashcam tab
  setOemMode(oemRecordingMode: OemMode) {
    setConfig({ oemRecordingMode });
    markChanged();
  },
  setOemFps(v: 'follow' | 15 | 30) {
    if (!get().oem.fpsLoaded) return;
    setConfig(
      v === 'follow'
        ? { oemFpsMode: 'follow' }
        : { oemFpsMode: 'fixed', oemFps: v },
    );
    markChanged();
  },
  setOemProxIdle(oemProximityIdle: boolean) {
    if (!get().oem.fpsLoaded) return;
    setConfig({ oemProximityIdle });
    markChanged();
  },
};
