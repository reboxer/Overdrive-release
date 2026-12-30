// Car: what the classic Dashboard shows, from the car API replies (DashboardStatusParser, DashboardFragment,
// DashboardInsightProvider). Text comes from the app's string resources, as on the classic screen.
import type {
  ChargingStatus,
  DaemonsReply,
  LastCharge,
  LearnedRangeReply,
  ParkingDelta,
  RecordingStats,
  SelectedModel,
  StorageSettings,
  VehicleStatus,
} from '@api/endpoints/dashboard';
import { tr } from '@i18n/useT';
import { carFileSize, carRelativeTime } from '@i18n/carFormat';
import { num } from '@i18n/number';
import { KM_TO_MI } from './units';

const DAY_MS = 24 * 60 * 60 * 1000;
export const LOW_SOC_PERCENT = 20;

const finite = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const atLeast = (v: unknown, min: number) => {
  const n = finite(v);
  return n != null && n >= min ? n : null;
};
const above = (v: unknown, min: number) => {
  const n = finite(v);
  return n != null && n > min ? n : null;
};

interface Distance {
  value: number;
  unit: string;
}

interface Charging {
  charging: boolean;
  full: boolean;
  fault: boolean;
  status: string | null;
  powerKw: number | null;
  powerEstimated: boolean;
  etaMin: number | null;
  sessionKwh: number | null;
  sessionApproximate: boolean;
}

interface Vehicle {
  soc: number | null;
  range: Distance | null;
  personalized: Distance | null;
  isPhev: boolean;
  evLeg: Distance | null;
  fuelLeg: Distance | null;
  fuelPercent: number | null;
  personalizedFirst: boolean;
  charging: Charging | null;
  recordingCameras: number | null;
}

export type VehicleState =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'ready'; vehicle: Vehicle };

function toCharging(c: ChargingStatus | undefined): Charging | null {
  if (!c) return null;
  const charging = !!c.charging;
  const full = !!c.full;
  const fault = !!c.fault || !!c.isError;
  if (!charging && !c.plugged && !full && !fault) return null;
  const placeholder =
    (c.powerSource ?? '').trim().toLowerCase() === 'nominalplaceholder';
  const power = above(c.powerKw ?? c.chargingPowerKW, 0);
  const session = above(c.sessionKwh, 0);
  const source = (c.sessionEnergySource ?? '').trim();
  const sourceKnown =
    session != null && source !== '' && source.toLowerCase() !== 'none';
  const incomplete = session != null && !!c.sessionEnergyIncomplete;
  const status = (c.status ?? '').trim();
  const eta = finite(c.timeToFullMin);
  return {
    charging,
    full,
    fault,
    status: status && status.toUpperCase() !== 'UNKNOWN' ? status : null,
    powerKw: placeholder ? null : power,
    powerEstimated: power != null && !placeholder && !!c.isEstimated,
    etaMin: eta != null && eta > 0 ? Math.trunc(eta) : null,
    sessionKwh: session,
    sessionApproximate:
      session != null &&
      (incomplete ||
        !!c.sessionEnergyEstimated ||
        !sourceKnown ||
        source.toLowerCase() !== 'metered_counter'),
  };
}

/** DashboardStatusParser.parse: /status plus the optional learned range. */
export function parseStatus(
  root: VehicleStatus | null,
  learned: LearnedRangeReply | null,
): VehicleState {
  if (!root || (root.status ?? 'ok') !== 'ok') return { kind: 'unavailable' };
  if (root.vehicleDataReady === false) return { kind: 'unavailable' };
  const socRaw = finite(root.soc?.percent);
  const soc = socRaw != null && socRaw >= 0 && socRaw <= 100 ? socRaw : null;
  const r = root.range;
  const rangeKm =
    atLeast(r?.totalRangeKm, 0) ?? atLeast(r?.elecRangeKm, 0) ?? null;
  const miles = (root.distanceUnit ?? '').toLowerCase() === 'mi';
  const toDistance = (km: number): Distance => ({
    value: Math.round(miles ? km * KM_TO_MI : km),
    unit: miles ? 'mi' : 'km',
  });

  const learnedEv =
    learned?.success === true
      ? above(learned.range?.predictedRangeKm, 0)
      : null;
  const learnedFuel =
    learned?.success === true
      ? above(learned.fuelRange?.predictedRangeKm, 0)
      : null;
  const hasLearned = learnedEv != null || learnedFuel != null;

  let personalized: Distance | null = null;
  let evLeg: Distance | null = null;
  let fuelLeg: Distance | null = null;
  let isPhev = false;
  let fuelPercent: number | null = null;
  if (r) {
    const halElec = atLeast(r.elecRangeKm, 0);
    const halFuel = atLeast(r.fuelRangeKm, 0);
    isPhev = !!r.isPhev;
    const fp = finite(r.fuelPercent);
    fuelPercent = fp != null && fp >= 0 && fp <= 100 ? fp : null;
    const ev =
      (hasLearned ? learnedEv : null) ?? above(r.personalized?.evKm, 0);
    const fuel =
      (hasLearned ? learnedFuel : null) ?? above(r.personalized?.fuelKm, 0);
    const evKm = ev ?? halElec;
    const fuelKm = isPhev ? fuel ?? halFuel : null;
    const learnedLeg = ev != null || fuel != null;
    const personalizedKm = !learnedLeg
      ? null
      : isPhev
      ? (evKm ?? 0) + (fuelKm ?? 0)
      : ev;
    personalized =
      personalizedKm != null && personalizedKm > 0
        ? toDistance(personalizedKm)
        : null;
    evLeg = evKm != null ? toDistance(evKm) : null;
    fuelLeg = fuelKm != null ? toDistance(fuelKm) : null;
  }

  const charging = toCharging(root.charging);
  const range = rangeKm != null ? toDistance(rangeKm) : null;
  if (soc == null && range == null && charging == null)
    return { kind: 'unavailable' };
  return {
    kind: 'ready',
    vehicle: {
      soc,
      range,
      personalized,
      isPhev,
      evLeg,
      fuelLeg,
      fuelPercent,
      personalizedFirst: root.personalizedRangeFirst !== false,
      charging,
      recordingCameras: Array.isArray(root.recording)
        ? root.recording.length
        : null,
    },
  };
}

export const pending = () => tr('dashboard.metric_value_pending');

const distanceText = (d: Distance) =>
  tr('dashboard.modern_distance', { value: d.value, unit: d.unit });

/** The hero's state line under the bar. */
export function heroSubtitle(state: VehicleState): string {
  if (state.kind === 'loading') return tr('dashboard.modern_updating');
  if (state.kind === 'unavailable')
    return tr('dashboard.modern_vehicle_unavailable');
  const c = state.vehicle.charging;
  if (c?.fault) return tr('dashboard.modern_charge_fault');
  if (c?.full) return tr('dashboard.modern_charge_complete');
  if (c?.charging) return tr('dashboard.modern_charging');
  return tr('dashboard.modern_vehicle_connected');
}

/** Headline and secondary range, as the owner's "personalized first" preference orders them. */
export function rangeLines(v: Vehicle) {
  const vehicleFirst = !v.personalizedFirst && v.range != null;
  const primary = vehicleFirst ? v.range : v.personalized ?? v.range;
  const caption = vehicleFirst
    ? tr('dashboard.modern_vehicle_range')
    : v.personalized != null
    ? tr('dashboard.modern_personalized_range')
    : tr('dashboard.dash_range_caption');
  const secondary =
    v.personalized != null && v.range != null
      ? {
          label: tr(
            vehicleFirst
              ? 'dashboard.modern_personalized_range'
              : 'dashboard.modern_vehicle_range',
          ),
          value: distanceText(vehicleFirst ? v.personalized : v.range),
        }
      : null;
  return { primary, caption, secondary };
}

/** PHEV split under the gauge: "EV 234 km · Fuel 320 km (62%)"; null on BEVs. */
export function rangeBreakdown(v: Vehicle): string | null {
  if (!v.isPhev || (v.evLeg == null && v.fuelLeg == null)) return null;
  const parts: string[] = [];
  if (v.evLeg)
    parts.push(
      tr('dashboard.modern_breakdown_ev', {
        value: v.evLeg.value,
        unit: v.evLeg.unit,
      }),
    );
  if (v.fuelLeg)
    parts.push(
      v.fuelPercent != null
        ? tr('dashboard.modern_breakdown_fuel_pct', {
            value: v.fuelLeg.value,
            unit: v.fuelLeg.unit,
            percent: num(v.fuelPercent, 0),
          })
        : tr('dashboard.modern_breakdown_fuel', {
            value: v.fuelLeg.value,
            unit: v.fuelLeg.unit,
          }),
    );
  return parts.join(' · ');
}

function chargeDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return h === 0
    ? tr('dashboard.modern_minutes', { n: minutes })
    : tr('dashboard.modern_hours_minutes', { hours: h, minutes: minutes % 60 });
}

/** The charging row: the state word (hidden while values say it) and the values. */
export function chargingRow(c: Charging) {
  const state = c.fault
    ? tr('dashboard.modern_charge_fault')
    : c.full
    ? tr('dashboard.modern_charge_complete')
    : c.charging
    ? tr('dashboard.modern_charging')
    : tr(
        (
          {
            SCHEDULED: 'dashboard.modern_charge_scheduled',
            TERMINATED: 'dashboard.modern_charge_stopped',
            TIMEOUT: 'dashboard.modern_charge_timed_out',
            DISCHARGING: 'dashboard.modern_discharging',
          } as Record<string, string>
        )[c.status ?? ''] ?? 'dashboard.modern_plugged_in',
      );
  const values: string[] = [];
  if (c.powerKw != null)
    values.push(
      tr(
        c.powerEstimated
          ? 'dashboard.modern_charge_power_estimated'
          : 'dashboard.modern_charge_power',
        { n: num(c.powerKw, 1) },
      ),
    );
  if (c.etaMin != null)
    values.push(
      tr('dashboard.dash_charge_eta_left', { time: chargeDuration(c.etaMin) }),
    );
  if (c.sessionKwh != null) {
    const kwh = tr('dashboard.modern_charge_session', {
      n: num(c.sessionKwh, 1),
    });
    values.push(
      tr('dashboard.dash_charge_session_inline', {
        energy: (c.sessionApproximate ? '~' : '+') + kwh,
      }),
    );
  }
  const stateImplied = c.charging && !c.fault && !c.full && values.length > 0;
  return { state: stateImplied ? null : state, values, fault: c.fault };
}

// ---- Services and remote access (DaemonsViewModel on the classic screen) ----

export type Tone = 'live' | 'idle' | 'attention';

export interface Services {
  running: number;
  total: number;
  tone: Tone;
  alert: boolean;
}

/** ALERT when a core service is stopped; starting ones count as fine but idle. */
export function services(d: DaemonsReply | null): Services | null {
  const list = d?.daemons;
  if (!list || list.length === 0) return null;
  const running = list.filter(x => x.running === true).length;
  const core = list.filter(x => x.group === 'core');
  const alert = core.some(x => x.running === false && !x.starting);
  const starting = core.some(x => x.starting);
  return {
    running,
    total: list.length,
    alert,
    tone: alert ? 'attention' : core.length > 0 && !starting ? 'live' : 'idle',
  };
}

export interface Tunnel {
  type: string;
  url: string;
}

/** The tunnels the classic card offers a QR for, in its order (TunnelDisplayPolicy). */
const QR_TUNNELS = ['cloudflared', 'zrok', 'tailscale'];
const TUNNEL_DAEMON: Record<string, string> = {
  zrok: 'ZROK_TUNNEL',
  cloudflared: 'CLOUDFLARED_TUNNEL',
  tailscale: 'TAILSCALE_TUNNEL',
};

/** DashboardFragment.labelFor: the tunnel's label resource, or its id. */
export function tunnelName(type: string): string {
  const key = `dashboard.tunnel_label_${type}`;
  const label = tr(key);
  return label === key ? type : label;
}

/** Remote access: online once a tunnel has a URL, connecting while one runs without one. */
export function remote(d: DaemonsReply | null) {
  const list = (d?.tunnels ?? []).filter(t => QR_TUNNELS.includes(t.type));
  const available: Tunnel[] = QR_TUNNELS.flatMap(type => {
    const t = list.find(x => x.type === type && x.running !== false && !!x.url);
    return t?.url ? [{ type, url: t.url }] : [];
  });
  const kind: 'online' | 'connecting' | 'failed' | 'off' =
    available.length > 0
      ? 'online'
      : list.some(t => t.state === 'failed')
      ? 'failed'
      : list.length > 0
      ? 'connecting'
      : 'off';
  return { kind, available };
}

/** What the QR area says while no tunnel has a URL (getTunnelPlaceholderText). */
export function tunnelPlaceholder(d: DaemonsReply | null): string {
  const daemons = d?.daemons;
  if (!daemons) return tr('dashboard.no_tunnel');
  const of = (type: string) => daemons.find(x => x.id === TUNNEL_DAEMON[type]);
  for (const type of ['zrok', 'cloudflared', 'tailscale'])
    if (of(type)?.starting) return tr(`dashboard.starting_${type}`);
  for (const type of ['zrok', 'cloudflared', 'tailscale'])
    if (of(type)?.running === true) return tr('dashboard.waiting_url');
  return tr('dashboard.no_tunnel');
}

/** "Online · Cloudflared · host" for the card's subtitle. */
export function onlineSummary(t: Tunnel): string {
  const host = t.url.match(/^[a-z][a-z0-9+.-]*:\/\/([^/:?#]+)/i)?.[1];
  return [tr('dashboard.tunnel_online'), tunnelName(t.type), host]
    .filter(Boolean)
    .join(' · ');
}

export function remoteChip(kind: ReturnType<typeof remote>['kind']): string {
  switch (kind) {
    case 'online':
      return tr('dashboard.dash_status_remote_on');
    case 'off':
      return tr('dashboard.dash_status_remote_off');
    case 'failed':
      return tr('dashboard.dash_status_remote_state', {
        state: tr('dashboard.tunnel_tile_failed'),
      });
    default:
      return tr('dashboard.dash_status_remote_state', {
        state: tr('dashboard.tunnel_connecting'),
      });
  }
}

export function remoteTile(kind: ReturnType<typeof remote>['kind']): string {
  switch (kind) {
    case 'online':
      return tr('dashboard.tunnel_online');
    case 'off':
      return tr('dashboard.tunnel_offline');
    case 'failed':
      return tr('dashboard.tunnel_tile_failed');
    default:
      return tr('dashboard.tunnel_connecting');
  }
}

// ---- Recordings and storage ----

export interface Storage {
  used: number;
  free: number;
  total: number;
}

/** RecordingsApiClient.parseStorageVolume: the active volume's free/total, recordings (+ sentry there) as used. */
export function storage(s: StorageSettings | null): Storage | null {
  if (!s || s.success !== true) return null;
  const vol = s.recordingsStorageTypeActive ?? 'INTERNAL';
  const [free, total] =
    vol === 'USB'
      ? [s.usbFreeSpace, s.usbTotalSpace]
      : vol === 'SD_CARD'
      ? [s.sdCardFreeSpace, s.sdCardTotalSpace]
      : [s.internalFreeSpace, s.internalTotalSpace];
  if (free == null || free < 0 || total == null || total <= 0) return null;
  let used = Math.max(0, s.recordingsSize ?? 0);
  if ((s.surveillanceStorageTypeActive ?? 'INTERNAL') === vol)
    used += Math.max(0, s.surveillanceSize ?? 0);
  return { used, free, total };
}

export const storageText = (s: Storage) =>
  tr('dashboard.modern_storage_summary', {
    used: carFileSize(s.used),
    free: carFileSize(s.free),
  });

/** null while the index warms up or is down: unknown rather than zero. */
export function clipsToday(stats: RecordingStats | null): number | null {
  if (
    !stats ||
    stats.success !== true ||
    stats.warming ||
    stats.indexUnavailable
  )
    return null;
  return stats.totalTodayCount ?? 0;
}

// ---- Vehicle line ----

// DashboardFragment.modelDisplayName.
const MODEL_NAMES: Record<string, string> = {
  seal: 'BYD Seal',
  atto3: 'BYD Atto 3',
  atto3evo: 'BYD Atto 3 Evo',
  atto2: 'BYD Atto 2',
  atto1: 'BYD Atto 1',
  han: 'BYD Han',
  tang: 'BYD Tang',
  song: 'BYD Song',
  qin: 'BYD Qin',
  dolphin: 'BYD Dolphin',
  sealion6: 'BYD Sealion 6',
  sealion7: 'BYD Sealion 7',
  shark: 'BYD Shark',
  sealu: 'BYD Seal U',
  seal6ev: 'BYD Seal 6 EV / Qin L EV',
  qinldmi: 'BYD Qin L DM-i',
  songplusev: 'BYD Song Plus EV',
  destroyer: 'BYD King GS / Destroyer 05',
  destroyer05: 'BYD King GS / Destroyer 05',
  king: 'BYD King GS / Destroyer 05',
  kinggs: 'BYD King GS / Destroyer 05',
};

export function modelName(id: string): string {
  const key = normalize(id);
  if (key === 'seagull') return tr('dashboard.vehicle_model_seagull');
  return MODEL_NAMES[key] ?? id.charAt(0).toUpperCase() + id.slice(1);
}

const ART: Record<string, string> = {
  seal: 'vehicle_seal',
  sealion7: 'vehicle_sealion7',
  sealu: 'vehicle_seal_u',
  sealudmi: 'vehicle_seal_u',
  songplusev: 'vehicle_seal_u',
  dolphin: 'vehicle_dolphin',
  atto3: 'vehicle_atto3',
  atto3evo: 'vehicle_atto3_evo',
  atto2: 'vehicle_atto2',
  han: 'vehicle_han',
  // No picture of their own yet: the closest body.
  qin: 'vehicle_han',
  qinldmi: 'vehicle_han',
  seal6ev: 'vehicle_han',
  tang: 'vehicle_tang',
  m6: 'vehicle_m6',
  seagull: 'vehicle_seagull',
  destroyer: 'vehicle_destroyer05',
  destroyer05: 'vehicle_destroyer05',
  king: 'vehicle_destroyer05',
  kinggs: 'vehicle_destroyer05',
  shark: 'vehicle_shark',
};

const normalize = (id: string | null | undefined) =>
  (id ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The model the owner picked; null while unset (an "unset" source is the platform default, not a choice). */
export function selectedModelId(m: SelectedModel | null): string | null {
  if (!m) return null;
  if (m.selectedModelId != null) return m.selectedModelId || null;
  if ((m.modelSource ?? '') === 'unset') return null;
  return m.modelId || null;
}

/** The drawable the classic VehicleArt picks; the picture for the platform's default while unset. */
export function vehicleArt(m: SelectedModel | null): string {
  const id = selectedModelId(m) ?? m?.modelId ?? null;
  return ART[normalize(id)] ?? 'vehicle_fallback';
}

/** The overline: "BYD Seal · 82.5 kWh", or "Tap to set". */
export function vehicleLine(
  m: SelectedModel | null,
  nominalKwh: number | null,
): string {
  if (nominalKwh == null || nominalKwh <= 0)
    return tr('dashboard.vehicle_tap_to_set');
  const id = selectedModelId(m);
  if (!id) return `${nominalKwh.toFixed(1)} kWh`;
  return tr('dashboard.dash_vehicle_line', {
    model: modelName(id),
    kwh: num(nominalKwh, 1),
  });
}

// ---- Recent activity (DashboardInsightProvider, without the welcome line) ----

type ActivityIcon =
  | 'battery_health'
  | 'sentry'
  | 'charging'
  | 'recording'
  | 'recording_storage';

export interface ActivityRow {
  text: string;
  /** The part to show in bold; without it, the numbers are. */
  bold?: string;
  icon: ActivityIcon;
  priority: number;
}

function minutesText(mins: number): string {
  if (mins < 60) return tr('dashboard.insight_minutes', { count: mins });
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0
    ? tr('dashboard.insight_hours', { count: h })
    : tr('dashboard.insight_hours_minutes', { hours: h, minutes: m });
}

export function activityRows(input: {
  parking: ParkingDelta | null;
  lastCharge: LastCharge | null;
  newestSentry: number | null;
  stats: RecordingStats | null;
  now: number;
}): ActivityRow[] {
  const rows: ActivityRow[] = [];
  const { parking: p, lastCharge: lc, newestSentry, now } = input;

  if (p && p.available !== false) {
    const d = finite(p.deltaSoc);
    const onTs = p.onTs ?? 0;
    if (
      d != null &&
      d < -0.5 &&
      d >= -100 &&
      onTs > 0 &&
      now - onTs <= 7 * DAY_MS
    ) {
      const soc = tr('dashboard.insight_percent_format', { n: num(-d, 1) });
      const kwh = finite(p.deltaKwh);
      rows.push({
        text:
          kwh != null && kwh < 0
            ? tr('dashboard.insight_parked_drained_kwh', {
                percent: soc,
                energy: tr('dashboard.insight_kwh_format', { n: num(-kwh, 1) }),
              })
            : tr('dashboard.insight_parked_drained', { percent: soc }),
        icon: 'battery_health',
        priority: 75,
      });
    }
  }

  if (newestSentry != null && newestSentry > 0) {
    const age = now - newestSentry;
    const time = carRelativeTime(newestSentry);
    if (age > 0 && age <= 7 * DAY_MS)
      rows.push({
        text: tr('dashboard.insight_last_alert', { time }),
        bold: time,
        icon: 'sentry',
        priority: 70,
      });
  }

  if (lc && lc.available !== false) {
    const kwh = finite(lc.energyAddedKwh);
    const mins = Math.trunc(lc.durationMinutes ?? 0);
    if (
      kwh != null &&
      kwh > 0.05 &&
      kwh <= 500 &&
      mins > 0 &&
      mins <= 7 * 24 * 60
    ) {
      const approximate = !!lc.energyIncomplete || lc.energyEstimated !== false;
      rows.push({
        text: tr('dashboard.insight_last_charge', {
          energy:
            (approximate ? '~' : '') +
            tr('dashboard.insight_kwh_format', { n: num(kwh, 1) }),
          duration: minutesText(mins),
        }),
        icon: 'charging',
        priority: 65,
      });
    }
  }

  const s = input.stats;
  if (s && s.success === true && !s.warming && !s.indexUnavailable) {
    const today = s.totalTodayCount ?? 0;
    if (today > 0)
      rows.push({
        text: tr('dashboard.insight_today_clips', { count: today }),
        icon: 'recording',
        priority: 55,
      });
    const total = s.totalCount ?? 0;
    const size = s.totalSize ?? 0;
    if (total > 50 && size > 0)
      rows.push({
        text: tr('dashboard.insight_storage_milestone', {
          total,
          size: carFileSize(size),
        }),
        icon: 'recording_storage',
        priority: 50,
      });
  }

  return rows.sort((a, b) => b.priority - a.priority).slice(0, 3);
}
