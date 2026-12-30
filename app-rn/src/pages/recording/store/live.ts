// Shared: the recording settings that save at once: overlay, cabin audio, place tagging, layout, native DVR.
import { recordingApi as api } from '@api/endpoints/recordingSettings';
import { showToast } from '@platform/toast';
import { switchNativeDvr } from '@features/dashcam/oemDashcam';
import { tr } from '@i18n/useT';
import { rt, merge, post, get, set, strengthOf, enqueue } from './state';

export async function loadTelemetry() {
  const wv = rt.telemetryWriteVersion;
  const data = await api.telemetry();
  if (!data || !data.success || wv !== rt.telemetryWriteVersion || !rt.alive)
    return;
  merge('telemetry', {
    enabled: !!data.enabled,
    catalog: data.fieldCatalog || null,
    // Don't repaint over a chip edit whose save hasn't landed.
    ...(data.fields && rt.telemetryInFlight === 0
      ? { fields: data.fields }
      : {}),
  });
}

function postTelemetry<R extends object>(body: unknown) {
  rt.telemetryWriteVersion++;
  return post<R & { success: boolean }>(
    '/api/settings/telemetry-overlay',
    body,
  );
}

export async function loadAudio() {
  if (rt.audioWritesPending > 0) return;
  const wv = rt.audioWriteVersion;
  const data = await api.audio();
  if (
    data &&
    data.success &&
    rt.audioWritesPending === 0 &&
    wv === rt.audioWriteVersion
  )
    merge('audio', { enabled: !!data.enabled });
}

export async function loadGeocoding() {
  if (rt.geoWritesPending > 0) return;
  const wv = rt.geoWriteVersion;
  const data = await api.geocoding();
  if (
    !data ||
    !data.success ||
    rt.geoWritesPending > 0 ||
    wv !== rt.geoWriteVersion
  )
    return;
  const rec = data.recording || {};
  merge('geo', {
    enabled: !!rec.enabled,
    allowOnline: !!rec.allowOnline,
    embedLocation: !!rec.embedLocation,
    url: (data.advanced || {}).customNominatimBase || '',
    loaded: true,
  });
}

async function postGeo(delta: unknown) {
  rt.geoWriteVersion++;
  rt.geoWritesPending++;
  try {
    return await post<{
      success: boolean;
      recording?: {
        enabled?: boolean;
        allowOnline?: boolean;
        embedLocation?: boolean;
      };
      advanced?: { customNominatimBase?: string };
    }>('/api/settings/geocoding', delta);
  } finally {
    rt.geoWritesPending--;
  }
}

export async function loadLayout() {
  if (get().layout.pending) return;
  const wv = rt.layoutWriteVersion;
  const data = await api.layout();
  if (
    !data ||
    !data.success ||
    get().layout.pending ||
    wv !== rt.layoutWriteVersion
  )
    return;
  set({
    layout: {
      layout: data.layout || 'standard',
      useWindshield: !!data.dashcamUseWindshield,
      windshieldAvailable: !!data.windshieldAvailable,
      pending: false,
    },
  });
}

export async function loadNativeDvr() {
  const data = await api.nativeDvr();
  if (data && data.success)
    merge('nativeDvr', { state: data.state || 'enabled', loaded: true });
}

/** A switch of the settings the app and the car share. */
async function saveShared(
  key: 'listAdvanced' | 'audioHold',
  on: boolean,
  section: string,
  data: object,
) {
  if (!get().hydrated || get()[key].busy) return;
  merge(key, { on, busy: true });
  const saved = await post('/api/settings/unified', { section, data });
  merge(key, { on: saved ? on : !on, busy: false });
  if (!saved)
    showToast(
      tr(
        key === 'audioHold'
          ? 'recording.audio_update_failed'
          : 'events.view_save_failed',
      ),
      'error',
    );
}

/** These save at once, without Apply. */
export const liveActions = {
  /** DiLink 5 (Tang) fisheye: its own key, saved live only. */
  setDl5(value: number) {
    const v = strengthOf(value);
    set({ dl5Strength: v });
    if (rt.dl5Debounce) clearTimeout(rt.dl5Debounce);
    rt.dl5Debounce = setTimeout(() => {
      post('/api/settings/unified', {
        section: 'recording',
        data: { dilink5FisheyeStrength: v },
      });
    }, 200);
  },

  async toggleTelemetry(enabled: boolean) {
    if (!get().hydrated || get().telemetry.busy) return;
    merge('telemetry', { busy: true, enabled });
    const data = await postTelemetry<{ enabled?: boolean }>({ enabled });
    if (data) {
      merge('telemetry', { enabled: !!data.enabled });
      showToast(
        data.enabled
          ? tr('recording.telemetry_overlay_enabled')
          : tr('recording.telemetry_overlay_disabled'),
        'success',
      );
    } else {
      merge('telemetry', { enabled: !enabled });
      showToast(tr('recording.overlay_update_failed'), 'error');
    }
    merge('telemetry', { busy: false });
  },

  async toggleOemTelemetry(enabled: boolean) {
    if (!get().hydrated || get().telemetry.oemBusy) return;
    merge('telemetry', { oemBusy: true, oemEnabled: enabled });
    // Only the OEM key: the pano overlay stays as set elsewhere.
    const data = await postTelemetry<{ oemDashcamEnabled?: boolean }>({
      oemDashcamEnabled: enabled,
    });
    if (!data) {
      merge('telemetry', { oemEnabled: !enabled });
      showToast(tr('common.error'), 'error');
    } else
      merge('telemetry', {
        oemEnabled:
          data.oemDashcamEnabled == null ? enabled : !!data.oemDashcamEnabled,
      });
    merge('telemetry', { oemBusy: false });
  },

  /** Saves the whole field list of one overlay flow. */
  async toggleField(flow: string, key: string, on: boolean) {
    if (!get().hydrated) return;
    const tel = get().telemetry;
    const current = tel.fields[flow] || [];
    const keys = (tel.catalog || [])
      .map(f => f.key)
      .filter(k => (k === key ? on : current.includes(k)));
    const busyKey = `${flow}:${key}`;
    merge('telemetry', {
      fields: { ...tel.fields, [flow]: keys },
      fieldBusy: [...tel.fieldBusy, busyKey],
    });
    rt.telemetryInFlight++;
    let failed = false;
    try {
      const data = await postTelemetry<{ fields?: Record<string, string[]> }>({
        fields: { [flow]: keys },
      });
      failed = !data;
      if (data && data.fields) merge('telemetry', { fields: data.fields });
    } finally {
      rt.telemetryInFlight--;
      merge('telemetry', {
        fieldBusy: get().telemetry.fieldBusy.filter(k => k !== busyKey),
      });
      if (rt.telemetryInFlight === 0 && failed) await loadTelemetry();
    }
  },

  async toggleAudio(enabled: boolean) {
    if (!get().hydrated || get().audio.busy) return;
    rt.audioWriteVersion++;
    rt.audioWritesPending++;
    set({ audio: { enabled, busy: true } });
    const data = await post<{ success: boolean; enabled?: boolean }>(
      '/api/settings/audio-recording',
      { enabled },
    );
    if (data)
      showToast(
        data.enabled
          ? tr('recording.audio_enabled_toast')
          : tr('recording.audio_disabled_toast'),
        'success',
      );
    else showToast(tr('recording.audio_update_failed'), 'error');
    rt.audioWritesPending--;
    set({ audio: { enabled: data ? !!data.enabled : !enabled, busy: false } });
  },

  async toggleGeoEnabled(enabled: boolean) {
    if (!get().hydrated || get().geo.busy) return;
    merge('geo', { enabled, busy: true });
    const r = await postGeo({ recording: { enabled } });
    if (r) {
      const on = !!(r.recording || {}).enabled;
      merge('geo', { enabled: on });
      showToast(
        on
          ? tr('recording.geocoding_enabled_toast')
          : tr('recording.geocoding_disabled_toast'),
        'success',
      );
    } else {
      merge('geo', { enabled: !enabled });
      showToast(tr('recording.geocoding_update_failed'), 'error');
    }
    merge('geo', { busy: false });
  },

  async toggleGeoOnline(allowOnline: boolean) {
    if (!get().hydrated || get().geo.busy || !get().geo.enabled) return;
    merge('geo', { allowOnline, busy: true });
    const r = await postGeo({ recording: { allowOnline } });
    if (r && r.recording)
      merge('geo', { allowOnline: !!r.recording.allowOnline });
    else {
      merge('geo', { allowOnline: !allowOnline });
      showToast(tr('recording.geocoding_update_failed'), 'error');
    }
    merge('geo', { busy: false });
  },

  async toggleGeoEmbed(embedLocation: boolean) {
    if (!get().hydrated || get().geo.busy) return;
    merge('geo', { embedLocation, busy: true });
    const r = await postGeo({ recording: { embedLocation } });
    const kept = r?.recording?.embedLocation;
    merge('geo', { embedLocation: r ? !!kept : !embedLocation, busy: false });
    if (!r) showToast(tr('recording.geocoding_update_failed'), 'error');
  },

  toggleListAdvanced: (on: boolean) =>
    saveShared('listAdvanced', on, 'recordings', {
      listAdvanced: on,
    }),

  toggleAudioHold: (on: boolean) =>
    saveShared('audioHold', on, 'recording', { audioHoldInPark: on }),

  async saveGeoUrl(value: string) {
    if (!get().hydrated || get().geo.busy || !get().geo.enabled) return;
    const url = value.trim();
    merge('geo', { url, busy: true });
    const r = await postGeo({ advanced: { customNominatimBase: url } });
    if (r && r.advanced)
      merge('geo', { url: r.advanced.customNominatimBase || '' });
    else {
      // Show what the car kept, once the queued writes are done.
      await enqueue(async () => undefined);
      merge('geo', { busy: false });
      await loadGeocoding();
      showToast(tr('recording.geocoding_update_failed'), 'error');
    }
    merge('geo', { busy: false });
  },

  async saveLayout(layout: 'standard' | 'dashcam', useWindshield: boolean) {
    if (!get().hydrated || get().layout.pending) return;
    const prev = get().layout;
    rt.layoutWriteVersion++;
    set({ layout: { ...prev, layout, useWindshield, pending: true } });
    const data = await post<{
      success: boolean;
      layout?: 'standard' | 'dashcam';
      dashcamUseWindshield?: boolean;
      windshieldAvailable?: boolean;
    }>('/api/settings/recording-layout', {
      layout,
      dashcamUseWindshield: useWindshield,
    });
    if (data) {
      const next = data.layout || 'standard';
      set({
        layout: {
          layout: next,
          useWindshield: !!data.dashcamUseWindshield,
          windshieldAvailable: !!data.windshieldAvailable,
          pending: false,
        },
      });
      showToast(
        next === 'dashcam'
          ? tr('recording.layout_dashcam_toast')
          : tr('recording.layout_standard_toast'),
        'success',
      );
    } else {
      set({ layout: { ...prev, pending: false } });
      showToast(tr('recording.layout_update_failed'), 'error');
    }
  },

  async toggleNativeDvr() {
    if (get().nativeDvr.busy) return;
    merge('nativeDvr', { busy: true });
    const state = await switchNativeDvr(get().nativeDvr.state === 'disabled');
    merge('nativeDvr', { busy: false, ...(state && { state }) });
  },
};
