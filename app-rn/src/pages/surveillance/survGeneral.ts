// Shared: the General tab's cards below the main one, ported from roi-schedule.js (ScheduleEditor),
// and surveillance.js (screen deterrent, Cloud Deterrent,
// impact detection, place tagging). They save at once; the schedule has its own Save button.
import { apiPost, apiTry } from '@api/client';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { tr } from '@i18n/useT';
import { clamp, two } from '@lib/values';
import {
  bump,
  enqueue,
  get,
  latest,
  rt,
  saveField,
  set,
  setConfig,
  setSaved,
  write,
  type Config,
  type DeterrentAction,
  type ScheduleRule,
  type SurvState,
} from './survCore';
import { weekdays } from '@i18n/dateText';

// ---- schedule ----

const snapshot = (s: SurvState['schedule']) =>
  JSON.stringify({ en: s.enabled, rules: s.rules });

export const ruleError = (r: ScheduleRule) =>
  r.days.length === 0
    ? tr('roi.err_select_day')
    : r.startHour === r.endHour && r.startMin === r.endMin
    ? tr('roi.err_identical')
    : null;
export const overnight = (r: ScheduleRule) =>
  r.startHour > r.endHour ||
  (r.startHour === r.endHour && r.startMin > r.endMin);
export const hhmm = (h: number, m: number) => `${two(h)}:${two(m)}`;

/** The status line under Save (updateSummary): text and tone. */
export function scheduleSummary(s: SurvState['schedule']): {
  text: string;
  tone: 'muted' | 'warn' | 'ok';
} {
  if (!s.enabled) return { text: tr('roi.schedule_off'), tone: 'muted' };
  if (s.rules.length === 0)
    return { text: tr('roi.add_time_window'), tone: 'muted' };
  if (s.rules.some(ruleError))
    return { text: tr('roi.fix_errors'), tone: 'warn' };
  const parts = s.rules.map(r => {
    let ts = `${hhmm(r.startHour, r.startMin)}–${hhmm(r.endHour, r.endMin)}`;
    if (overnight(r)) ts += ` ${tr('roi.next_day_paren')}`;
    return `${r.days.map(d => weekdays()[d]).join(',')} ${ts}`;
  });
  return { text: parts.join(' | '), tone: 'ok' };
}

const setSchedule = (p: Partial<SurvState['schedule']>) =>
  set(s => ({ schedule: { ...s.schedule, ...p } }));

function scheduleBlocked() {
  if (get().schedule.loaded) return false;
  showToast(tr('roi.schedule_not_loaded'), 'error');
  return true;
}

export async function loadSchedule() {
  // Skip while the user is editing, like a reconnect does.
  const cur = get().schedule;
  if (cur.loaded && cur.savedJson !== null && snapshot(cur) !== cur.savedJson)
    return;
  const seq = ++rt.scheduleSeq;
  const d = await apiTry<{
    success?: boolean;
    config?: {
      scheduleEnabled?: boolean;
      scheduleRules?: Partial<ScheduleRule>[];
    };
  }>('/api/surveillance/config');
  if (!d || d.success === false || seq < rt.scheduleOk) return;
  rt.scheduleOk = seq;
  const cfg = d.config || {};
  const enabled = cfg.scheduleEnabled || false;
  const rules = (cfg.scheduleRules || []).map(r => ({
    days: r.days || [],
    startHour: r.startHour || 0,
    startMin: r.startMin || 0,
    endHour: r.endHour ?? 23,
    endMin: r.endMin ?? 59,
  }));
  const next = { enabled, rules };
  setSchedule({
    ...next,
    loaded: true,
    savedEnabled: enabled,
    savedJson: JSON.stringify({ en: enabled, rules }),
  });
}

export const schedule = {
  toggle(enabled: boolean) {
    if (scheduleBlocked()) return;
    setSchedule({ enabled });
  },
  addRule() {
    if (scheduleBlocked()) return;
    setSchedule({
      enabled: true,
      rules: [
        ...get().schedule.rules,
        {
          days: [1, 2, 3, 4, 5],
          startHour: 18,
          startMin: 0,
          endHour: 8,
          endMin: 0,
        },
      ],
    });
  },
  removeRule(i: number) {
    setSchedule({ rules: get().schedule.rules.filter((_, j) => j !== i) });
  },
  updateRule(i: number, p: Partial<ScheduleRule>) {
    setSchedule({
      rules: get().schedule.rules.map((r, j) => (j === i ? { ...r, ...p } : r)),
    });
  },
  toggleDay(i: number, day: number) {
    const r = get().schedule.rules[i];
    const days = r.days.includes(day)
      ? r.days.filter(d => d !== day)
      : [...r.days, day].sort();
    schedule.updateRule(i, { days });
  },
  async save() {
    if (scheduleBlocked()) return;
    let { enabled } = get().schedule;
    const { rules } = get().schedule;
    if (enabled && rules.length === 0) {
      enabled = false;
      setSchedule({ enabled });
    }
    if (enabled && rules.some(ruleError)) {
      showToast(tr('roi.fix_errors_first'), 'error');
      return;
    }
    const sent = snapshot({ ...get().schedule, enabled });
    setSchedule({ saving: true });
    try {
      await apiPost('/api/surveillance/config', {
        scheduleEnabled: enabled,
        scheduleRules: rules.map(r => ({ ...r })),
      });
      setSchedule({ savedJson: sent, savedEnabled: enabled });
      showToast(tr('roi.schedule_saved'), 'success');
    } catch {
      showToast(tr('roi.save_failed'), 'error');
    } finally {
      setSchedule({ saving: false });
    }
  },
};

// ---- screen deterrent ----

/** Saves one screen-deterrent field; the newest write per field wins. */
function saveDeterrentField<K extends keyof Config>(key: K, value: Config[K]) {
  saveField(
    key,
    value,
    () => write('/api/surveillance/config', { [key]: value }),
    {
      fail: tr('surveillance.screen_deterrent_save_failed'),
      useError: true,
    },
  );
}

function uploadError(reason: string) {
  const head = tr('surveillance.screen_deterrent_upload_failed');
  showToast(reason ? `${head} — ${reason}` : head, 'error');
}

const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_VIDEO = 10 * 1024 * 1024;

/** Posts a picked or downloaded file as a data URL (uploadScreenDeterrentImage). */
async function uploadAsset(
  name: string,
  size: number,
  type: string,
  dataUrl: string,
) {
  const isVideo = type.indexOf('video/') === 0 || /\.mp4$/i.test(name);
  if (size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) {
    uploadError(
      isVideo
        ? tr('surveillance.screen_deterrent_video_too_large')
        : tr('surveillance.screen_deterrent_too_large'),
    );
    return false;
  }
  if (size === 0) {
    uploadError(tr('surveillance.screen_deterrent_empty_file'));
    return false;
  }
  try {
    const data = await apiPost<{
      success?: boolean;
      path?: string;
      assetType?: string;
      error?: string;
    }>('/api/surveillance/screen-deterrent/image', {
      filename: name,
      dataBase64: dataUrl,
    });
    if (data && data.success) {
      const assetType =
        data.assetType || (/\.mp4$/i.test(data.path || '') ? 'video' : 'image');
      setConfig({
        screenDeterrentImagePath: data.path || '',
        screenDeterrentHasImage: true,
        screenDeterrentAssetType: assetType,
      });
      set(s => ({ assetRev: s.assetRev + 1 }));
      showToast(
        assetType === 'video'
          ? tr('surveillance.screen_deterrent_video_upload_ok')
          : tr('surveillance.screen_deterrent_upload_ok'),
        'success',
      );
      return true;
    }
    uploadError((data && data.error) || '');
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    const http = /HTTP (\d+)/.exec(msg);
    uploadError(
      http
        ? tr('surveillance.screen_deterrent_server_status', {
            status: `HTTP ${http[1]}`,
          })
        : tr('surveillance.screen_deterrent_network_error'),
    );
  }
  return false;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadBlob(name: string, blob: Blob) {
  let dataUrl = '';
  try {
    dataUrl = await blobToDataUrl(blob);
  } catch {
    uploadError(tr('surveillance.screen_deterrent_read_failed'));
    return false;
  }
  if (!dataUrl) {
    uploadError(tr('surveillance.screen_deterrent_read_failed'));
    return false;
  }
  return uploadAsset(name, blob.size, blob.type || '', dataUrl);
}

const setTheme = (file: string, state: 'busy' | 'ok' | 'fail' | null) =>
  set(s => {
    const themes = { ...s.themes };
    if (state) themes[file] = state;
    else delete themes[file];
    return { themes };
  });

export type ScreenLimit =
  | 'screenDeterrentMaxSessionSeconds'
  | 'screenDeterrentCooldownSeconds';

export const deterrent = {
  setScreenEnabled: (on: boolean) =>
    saveDeterrentField('screenDeterrentEnabled', on),
  previewDuration: (v: number) =>
    setConfig({ screenDeterrentDurationSeconds: v }),
  saveDuration(value: number) {
    const v = clamp(Math.round(value) || 3, 3, 30);
    saveDeterrentField('screenDeterrentDurationSeconds', v);
  },
  setScreenTrigger: (v: Config['screenDeterrentTrigger']) =>
    saveDeterrentField('screenDeterrentTrigger', v),
  setScreenZone: (v: Config['screenDeterrentZone']) =>
    saveDeterrentField('screenDeterrentZone', v),
  previewLimit: (key: ScreenLimit, v: number) => setConfig({ [key]: v }),
  /** 0 is off; a warning can't be limited to under 10 s. */
  saveLimit(key: ScreenLimit, v: number) {
    const longest = key === 'screenDeterrentMaxSessionSeconds';
    saveDeterrentField(
      key,
      v <= 0 ? 0 : longest ? clamp(v, 10, 60) : Math.min(v, 3600),
    );
  },
  /** Typing: saved 600 ms after the last key. */
  setMessage(value: string) {
    const v = value.substring(0, 120);
    setConfig({ screenDeterrentMessage: v });
    if (rt.messageTimer) clearTimeout(rt.messageTimer);
    rt.messageTimer = setTimeout(() => {
      rt.messageTimer = null;
      saveDeterrentField(
        'screenDeterrentMessage',
        get().config.screenDeterrentMessage,
      );
    }, 600);
  },
  async removeAsset() {
    const ok = await confirmDialog({
      title: tr('surveillance.screen_deterrent_remove_title'),
      body: tr('surveillance.screen_deterrent_remove_body'),
      confirmLabel: tr('surveillance.screen_deterrent_remove'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    try {
      await enqueue(() =>
        write('/api/surveillance/config', { clearScreenDeterrentImage: true }),
      );
      setConfig({
        screenDeterrentImagePath: '',
        screenDeterrentHasImage: false,
        screenDeterrentAssetType: '',
      });
      set(s => ({ assetRev: s.assetRev + 1 }));
    } catch (e) {
      uploadError(
        e instanceof Error && e.message
          ? e.message
          : tr('surveillance.screen_deterrent_remove_failed'),
      );
    }
  },
  async downloadTheme(url: string, file: string) {
    setTheme(file, 'busy');
    let ok = false;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      ok = await uploadBlob(
        file,
        blob.type ? blob : blob.slice(0, blob.size, 'image/gif'),
      );
    } catch {
      showToast(tr('surveillance.theme_download_failed'), 'error');
    }
    setTheme(file, ok ? 'ok' : 'fail');
    setTimeout(() => setTheme(file, null), 2000);
  },
  async test() {
    try {
      const data = await apiPost<{ success?: boolean; error?: string }>(
        '/api/surveillance/screen-deterrent/test',
        {},
      );
      if (data && data.success)
        showToast(tr('surveillance.deterrent_test_ok'), 'success');
      else
        showToast(
          (data && data.error) || tr('surveillance.deterrent_test_failed'),
          'error',
        );
    } catch {
      showToast(tr('surveillance.deterrent_test_failed'), 'error');
    }
  },

  // Cloud Deterrent
  /** With a trigger both go in one write: lights and horn never run on the trigger being replaced. */
  async setAction(v: DeterrentAction, trigger?: Config['deterrentTrigger']) {
    const also = trigger && { deterrentTrigger: trigger };
    const before = get().config.deterrentTrigger;
    if (also) setConfig(also);
    let taken = false;
    await saveField(
      'deterrentAction',
      v,
      async () => {
        await write('/api/surveillance/config', {
          deterrentAction: v,
          ...also,
        });
        taken = true;
        if (also) setSaved(also);
      },
      {
        fail: tr('surveillance.deterrent_action_save_failed'),
        useError: true,
      },
    );
    if (!taken && trigger && get().config.deterrentTrigger === trigger)
      setConfig({
        deterrentTrigger: get().saved?.deterrentTrigger ?? before,
      });
  },
  setTrigger: (v: Config['deterrentTrigger']) =>
    saveField(
      'deterrentTrigger',
      v,
      () => write('/api/surveillance/config', { deterrentTrigger: v }),
      {
        fail: tr('surveillance.deterrent_trigger_save_failed'),
        useError: true,
      },
    ),
  setZone: (v: Config['deterrentZone']) =>
    saveField(
      'deterrentZone',
      v,
      () => write('/api/surveillance/config', { deterrentZone: v }),
      {
        fail: tr('surveillance.deterrent_zone_save_failed'),
        useError: true,
      },
    ),
  /** Hours as minutes after midnight; all three fields go in one write. */
  setSchedule(p: {
    deterrentScheduleEnabled?: boolean;
    deterrentScheduleStartMin?: number;
    deterrentScheduleEndMin?: number;
  }) {
    const c = get().config;
    const prev = {
      deterrentScheduleEnabled: c.deterrentScheduleEnabled === true,
      deterrentScheduleStartMin: c.deterrentScheduleStartMin,
      deterrentScheduleEndMin: c.deterrentScheduleEndMin,
    };
    const next = { ...prev, ...p };
    const version = bump('deterrentSchedule');
    setConfig(next);
    enqueue(() => write('/api/surveillance/config', next)).then(
      () => {
        setSaved(next);
      },
      (e: unknown) => {
        if (!latest('deterrentSchedule', version)) return;
        const saved = get().saved;
        setConfig(
          saved
            ? {
                deterrentScheduleEnabled: saved.deterrentScheduleEnabled,
                deterrentScheduleStartMin: saved.deterrentScheduleStartMin,
                deterrentScheduleEndMin: saved.deterrentScheduleEndMin,
              }
            : prev,
        );
        showToast(
          (e instanceof Error && e.message) ||
            tr('surveillance.deterrent_hours_save_failed'),
          'error',
        );
      },
    );
  },

  // Impact detection
  setImpact<
    K extends 'impactDetection' | 'impactSensitivity' | 'impactDeterrentAction',
  >(key: K, value: Config[K]) {
    saveField(
      key,
      value,
      () => write('/api/surveillance/config', { [key]: value }),
      {
        fail: tr('surveillance.impact_save_failed'),
        useError: true,
      },
    ).then(() => refreshImpactStatus());
  },
};

const impactStates = (): Record<string, string> => ({
  registered: tr('surveillance.impact_status_registered'),
  sampling: tr('surveillance.impact_status_sampling'),
  unavailable: tr('surveillance.impact_status_unavailable'),
  stale: tr('surveillance.impact_status_stale'),
  inactive: tr('surveillance.impact_status_inactive'),
  waiting: tr('surveillance.impact_status_waiting'),
});

export async function refreshImpactStatus() {
  const setText = (impactStatus: string) => {
    if (get().impactStatus !== impactStatus) set({ impactStatus });
  };
  if (get().config.impactDetection !== true) {
    setText(tr('surveillance.impact_status_disabled'));
    return;
  }
  const data = await apiTry<{
    success?: boolean;
    status?: { state?: string; sensor?: string; samples?: number };
  }>('/api/surveillance/impact/status');
  if (get().config.impactDetection !== true) {
    setText(tr('surveillance.impact_status_disabled'));
    return;
  }
  if (!data || !data.success || !data.status) {
    setText(tr('surveillance.impact_status_error'));
    return;
  }
  const st = data.status;
  const label =
    (st.state && impactStates()[st.state]) ||
    tr('surveillance.impact_status_unknown');
  const samples =
    (st.samples || 0) > 0
      ? ` · ${tr('surveillance.impact_status_samples', { n: st.samples || 0 })}`
      : '';
  setText(label + (st.sensor ? ` · ${st.sensor}` : '') + samples);
}

// ---- place tagging ----

const setGeo = (p: Partial<SurvState['geo']>) =>
  set(s => ({ geo: { ...s.geo, ...p } }));

interface GeoReply {
  success?: boolean;
  surveillance?: {
    enabled?: boolean;
    allowOnline?: boolean;
    embedLocation?: boolean;
  };
  advanced?: { customNominatimBase?: string };
}

export async function loadGeocoding() {
  if (rt.geoWrites > 0) return false;
  const version = rt.geoVersion;
  const data = await apiTry<GeoReply>('/api/settings/geocoding');
  if (!data || !data.success || rt.geoWrites > 0 || version !== rt.geoVersion)
    return false;
  const sur = data.surveillance || {};
  setGeo({
    enabled: !!sur.enabled,
    allowOnline: !!sur.allowOnline,
    embedLocation: !!sur.embedLocation,
    url: (data.advanced || {}).customNominatimBase || '',
    loaded: true,
  });
  return true;
}

async function postGeo(delta: object): Promise<GeoReply | null> {
  rt.geoVersion++;
  rt.geoWrites++;
  setGeo({ busy: true });
  try {
    return await enqueue(() =>
      write<GeoReply>('/api/settings/geocoding', delta),
    );
  } catch {
    return null;
  } finally {
    rt.geoWrites--;
    setGeo({ busy: false });
  }
}

export const geocoding = {
  async toggleEnabled(enabled: boolean) {
    if (!get().hydrated || get().geo.busy) return;
    setGeo({ enabled });
    const r = await postGeo({ surveillance: { enabled } });
    if (r) {
      const on = !!(r.surveillance || {}).enabled;
      setGeo({ enabled: on });
      showToast(
        on
          ? tr('surveillance.geocoding_enabled_toast')
          : tr('surveillance.geocoding_disabled_toast'),
        'success',
      );
    } else {
      setGeo({ enabled: !enabled });
      showToast(tr('surveillance.geocoding_update_failed'), 'error');
    }
  },
  async toggleOnline(allowOnline: boolean) {
    if (!get().hydrated || get().geo.busy) return;
    setGeo({ allowOnline });
    const r = await postGeo({ surveillance: { allowOnline } });
    if (r && r.surveillance)
      setGeo({ allowOnline: !!r.surveillance.allowOnline });
    else {
      setGeo({ allowOnline: !allowOnline });
      showToast(tr('surveillance.geocoding_update_failed'), 'error');
    }
  },
  async toggleEmbed(embedLocation: boolean) {
    if (!get().hydrated || get().geo.busy) return;
    setGeo({ embedLocation });
    const r = await postGeo({ surveillance: { embedLocation } });
    if (r?.surveillance)
      setGeo({ embedLocation: !!r.surveillance.embedLocation });
    else {
      setGeo({ embedLocation: !embedLocation });
      showToast(tr('surveillance.geocoding_update_failed'), 'error');
    }
  },
  setUrl: (url: string) => setGeo({ url }),
  async saveUrl() {
    if (!get().hydrated || get().geo.busy) return;
    const url = get().geo.url.trim();
    const r = await postGeo({ advanced: { customNominatimBase: url } });
    if (r && r.advanced) setGeo({ url: r.advanced.customNominatimBase || '' });
    else {
      await enqueue(async () => undefined);
      await loadGeocoding();
      showToast(tr('surveillance.geocoding_update_failed'), 'error');
    }
  },
};
