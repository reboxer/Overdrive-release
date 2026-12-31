// Shared: /api calls for charging sessions, stats, settings and location tariffs.
import type { Period } from '@components/calendar/period';
import { apiGet, apiPost, apiRaw } from '@api/client';

export const CHARGING_PAGE_SIZE = 20;

/** How sure the energy is: only a metered counter is an exact reading. */
interface EnergyTrust {
  energyIncomplete?: boolean;
  energyEstimated?: boolean;
  energySource?: string | null;
}

export interface ChargingSession extends EnergyTrust {
  id: number | string;
  startTime: number;
  endTime?: number | null;
  inProgress?: boolean;
  /** False when a session is open but no power flows. */
  chargingNow?: boolean;
  startSoc?: number | null;
  endSoc?: number | null;
  energyAdded?: number | null;
  peakPower?: number | null;
  avgPower?: number | null;
  rangeGained?: number | null;
  /** 1 none, 2 AC, 3 DC, 5 power out. */
  gunState?: number | null;
  isDc?: boolean | null;
  electricityRate?: number | null;
  cost?: number | null;
  timeToFullMin?: number | null;
  tempHigh?: number | null;
  tempLow?: number | null;
  tempAvg?: number | null;
  durationMinutes?: number | null;
  lat?: number | null;
  lng?: number | null;
  placeLabel?: string | null;
  startOdometerKm?: number | null;
  kmSinceLastCharge?: number | null;
  tariffId?: string | null;
  tariffLabel?: string | null;
  /** 'poisoned': its stored power contradicts the plug, so power and energy are hidden. */
  powerDataQuality?: string | null;
  calibration?: { qualified?: boolean } | null;
  livePowerKw?: number | null;
  /** The live power is worked out, not measured. */
  isEstimated?: boolean;
  /** What the cost is in. */
  currency?: string | null;
  /** What ended it, and the battery's last readings then; absent when it wasn't recorded. */
  stopSource?: string | null;
  lastBmsStateName?: string | null;
  lastBmsStateCode?: number | null;
  lastPackVoltageV?: number | null;
  lastPackCurrentA?: number | null;
  lastPackPowerKw?: number | null;
}

export interface LiveCharge {
  charging?: boolean;
  plugged?: boolean;
  full?: boolean;
  fault?: boolean;
  powerKw?: number | null;
  isEstimated?: boolean;
  powerSource?: string;
  socPercent?: number | null;
  sessionKwh?: number | null;
  sessionEnergyIncomplete?: boolean;
  sessionEnergyEstimated?: boolean;
  sessionEnergySource?: string | null;
  timeToFullMin?: number | null;
  rangeKm?: number | null;
  sohPercent?: number | null;
}

interface ChargingDay {
  /** Epoch ms. */
  day: number;
  energy?: number;
  cost?: number;
  /** How many of the day's sessions are. */
  incomplete?: number;
  estimated?: number;
}

export interface ChargingSummary {
  live?: LiveCharge;
  daily?: ChargingDay[];
  periodSessions?: number;
  periodEnergyKwh?: number;
  periodCost?: number;
  periodDcCount?: number;
  periodAcCount?: number;
  periodRangeGained?: number;
  periodIncompleteSessions?: number;
  periodEstimatedSessions?: number;
  avgCostPerKwh?: number | null;
  lifetimeSessions?: number;
  lifetimeEnergyKwh?: number;
  lifetimeCost?: number;
  lifetimeIncompleteSessions?: number;
  lifetimeEstimatedSessions?: number;
  sohTrend?: { day: number; soh: number }[];
}

export interface ChargingConfig {
  enabled?: boolean;
  electricityRate?: number;
  currency?: string;
  /** 0 uses the base rate. */
  dcRate?: number;
  isPhev?: boolean;
}

export interface SocPoint {
  t: number;
  soc?: number | null;
  charging?: boolean;
  range?: number | null;
  soh?: number | null;
}

export interface ChargingSample {
  t: number;
  /** Null: not measured then. */
  power?: number | null;
  soc?: number | null;
  temp?: number | null;
  tempHigh?: number | null;
  tempLow?: number | null;
}

export interface Tariff {
  id: string;
  label?: string;
  lat: number;
  lng: number;
  radiusM: number;
  acRate: number;
  dcRate: number;
  currency?: string;
  enabled?: boolean;
  useCount?: number;
}

export interface TariffList {
  tariffs: Tariff[];
  defaultTariffId?: string;
  /** The one whose circle the car is in. */
  matchedTariffId?: string;
  maxTariffs?: number;
  /** Where the car is; absent or 0,0 without a fix. */
  lat?: number | null;
  lng?: number | null;
}

/** What a tariff change answers: past charges are priced again. */
export interface TariffReply {
  success?: boolean;
  /** Saved, although pricing past charges again failed. */
  tariffSaved?: boolean;
  tariff?: Tariff;
  repriced?: number;
  repricingStatus?: string;
  error?: string;
}

/** A section is missing when the car could not read it. */
interface ChargingBootstrap {
  config?: ChargingConfig;
  summary?: ChargingSummary;
  soc?: SocPoint[];
  sessions?: ChargingSession[];
  tariffs?: TariffList;
}

const periodQuery = (p: Period) =>
  'days' in p
    ? `days=${p.days}`
    : `from=${p.from}${p.to === null ? '' : `&to=${p.to}`}`;

/** The finished charges of that time (and place), as a table. */
export const chargingExportPath = (p: Period, tariff: string | null) =>
  `/api/charging/export/sessions.csv?${periodQuery(p)}${
    tariff ? `&tariff=${encodeURIComponent(tariff)}` : ''
  }`;

type TariffsReply = { tariffs?: Tariff[]; meta?: Partial<TariffList> };

const tariffList = (r?: TariffsReply): TariffList | undefined =>
  r?.tariffs && { ...r.meta, tariffs: r.tariffs };

export async function getChargingBootstrap(
  period: Period,
  socHours: number,
  limit: number,
  signal?: AbortSignal,
): Promise<ChargingBootstrap> {
  const { bootstrap: b } = await apiGet<{
    bootstrap?: {
      config?: { config?: ChargingConfig };
      summary?: { summary?: ChargingSummary };
      soc?: { soc?: SocPoint[] };
      sessions?: { sessions?: ChargingSession[] };
      tariffs?: TariffsReply;
    };
  }>(
    `/api/charging/bootstrap?${periodQuery(
      period,
    )}&hours=${socHours}&points=300&limit=${limit}`,
    signal,
  );
  return {
    config: b?.config?.config,
    summary: b?.summary?.summary,
    soc: b?.soc?.soc,
    sessions: b?.sessions?.sessions,
    tariffs: tariffList(b?.tariffs),
  };
}

export interface ChargingOverview {
  summary?: ChargingSummary;
  sessions?: ChargingSession[];
}

/** The totals and the first page of sessions, read together so the live charge matches in both. */
export function getChargingOverview(
  period: Period,
  limit = CHARGING_PAGE_SIZE,
  signal?: AbortSignal,
): Promise<ChargingOverview> {
  return apiGet(
    `/api/charging/overview?${periodQuery(period)}&limit=${limit}`,
    signal,
  );
}

export async function getChargingSessions(
  period: Period,
  offset: number,
  limit = CHARGING_PAGE_SIZE,
  signal?: AbortSignal,
): Promise<ChargingSession[]> {
  const r = await apiGet<{ sessions?: ChargingSession[] }>(
    `/api/charging?${periodQuery(period)}&limit=${limit}&offset=${offset}`,
    signal,
  );
  return r.sessions ?? [];
}

export async function getSocHistory(
  hours: number,
  signal?: AbortSignal,
): Promise<SocPoint[]> {
  const r = await apiGet<{ soc?: SocPoint[] }>(
    `/api/charging/soc?hours=${hours}&points=300`,
    signal,
  );
  return r.soc ?? [];
}

export async function getChargingConfig(
  signal?: AbortSignal,
): Promise<ChargingConfig | undefined> {
  const r = await apiGet<{ config?: ChargingConfig }>(
    '/api/charging/config',
    signal,
  );
  return r.config;
}

/** The rate and currency are the Trips page's too. */
export async function saveChargingConfig(
  change: ChargingConfig,
): Promise<boolean> {
  const r = await apiPost<{ success?: boolean }>(
    '/api/charging/config',
    change,
  ).catch(() => null);
  return r?.success === true;
}

export async function getChargingSession(
  id: ChargingSession['id'],
  signal?: AbortSignal,
): Promise<ChargingSession> {
  const r = await apiGet<{ session?: ChargingSession }>(
    `/api/charging/${id}`,
    signal,
  );
  if (!r.session) throw new Error('No session');
  return r.session;
}

export async function getChargingSamples(
  id: ChargingSession['id'],
  signal?: AbortSignal,
): Promise<ChargingSample[]> {
  const r = await apiGet<{ samples?: ChargingSample[] }>(
    `/api/charging/${id}/samples`,
    signal,
  );
  return r.samples ?? [];
}

const succeeded = (path: string, body: object) =>
  apiPost<{ success?: boolean }>(path, body).then(
    r => r.success === true,
    () => false,
  );

/** null goes back to the calculated cost. */
export const saveChargingCost = (
  id: ChargingSession['id'],
  cost: number | null,
) => succeeded(`/api/charging/${id}/cost`, { cost: cost ?? -1 });

export const deleteChargingSession = (id: ChargingSession['id']) =>
  succeeded(`/api/charging/${id}/delete`, {});

export const clearChargingHistory = () =>
  succeeded('/api/charging/history/clear', {});

export async function getTariffs(
  signal?: AbortSignal,
): Promise<TariffList | undefined> {
  return tariffList(
    await apiGet<TariffsReply>('/api/charging/tariffs', signal),
  );
}

/** The reply also when the car refuses: it says why. Null when it could not be reached. */
const tariffChange = (
  path:
    | '/api/charging/tariffs'
    | '/api/charging/tariffs/delete'
    | '/api/charging/tariffs/default',
  body: object,
): Promise<TariffReply | null> =>
  apiRaw<TariffReply>(path, { method: 'POST', body }).then(
    r => r.data,
    () => null,
  );

/** With an id it changes that tariff, else it adds one. */
export const saveTariff = (tariff: Partial<Tariff>) =>
  tariffChange('/api/charging/tariffs', tariff);

export const deleteTariff = (id: string) =>
  tariffChange('/api/charging/tariffs/delete', { id });

/** The tariff for charges outside every circle; '' for none. */
export const setDefaultTariff = (id: string) =>
  tariffChange('/api/charging/tariffs/default', { id });
