// Shared: /api calls for head unit performance, and the data reset that lives under it.
import { apiGet, apiPost, apiRaw } from '@api/client';

/** The reset's categories, as the daemon names them. */
export type ResetCategory =
  | 'trips'
  | 'socHistory'
  | 'soh'
  | 'abrpToken'
  | 'bydCloud'
  | 'mediaRecordings'
  | 'mediaSurveillance'
  | 'mediaProximity'
  | 'mediaTrips';

interface ResetCategoryResult {
  success?: boolean;
  rowsDeleted?: number;
  filesDeleted?: number;
  error?: string | null;
}

interface ResetReply {
  success?: boolean;
  error?: string | null;
  results?: Partial<Record<ResetCategory, ResetCategoryResult>>;
}

/** GET /api/performance/soh: the battery's health and where the number comes from. */
export interface BatteryHealth {
  /** -1 or missing while there is none. */
  displaySoh?: number;
  displaySource?: string;
  modelId?: string | null;
  hasEstimate?: boolean;
  lastUpdated?: number;
  nominalCapacityKwh?: number;
  nominalSource?: string;
  estimatedCapacityKwh?: number;
  calibration?: { soh?: number; timestampMs?: number } | null;
  /** Plug-in hybrids: the most energy seen at a full charge. */
  frameAnchor?: {
    peakKwh?: number;
    samples?: number;
    requiredSamples?: number;
    mismatch?: boolean;
  } | null;
}

/** GET /api/performance: what the head unit and the app use right now. */
export interface PerfSnapshot {
  error?: string;
  /** app is per core (100 = one busy core), system the whole device. */
  cpu?: {
    system?: number;
    app?: number;
    cores?: number;
    freqMhz?: number;
    maxFreqMhz?: number;
    tempC?: number;
  };
  memory?: {
    totalMb?: number;
    usedMb?: number;
    usagePercent?: number;
    appTotalMb?: number;
    appNativeMb?: number;
    appJavaMb?: number;
    /** 0 or none: not measured. */
    tempC?: number;
  };
  /** usageSource freq_ratio_hardcoded: a guess from the clock, not a measurement. */
  gpu?: {
    usage?: number;
    freqMhz?: number;
    tempC?: number;
    usageSource?: string;
  };
  app?: { threads?: number; openFds?: number; gcCount?: number };
}

export interface ProcessRow {
  pid?: number;
  user?: string;
  state?: string;
  cpuTime?: string;
  cpuPercent?: number;
  memoryPercent?: number;
  residentBytes?: number;
  command?: string;
  isOverdrive?: boolean;
  /** The command that took this very list. */
  isSampler?: boolean;
}

export interface TopSnapshot {
  available?: boolean;
  error?: string;
  timestamp?: number;
  durationMs?: number;
  source?: string;
  tasks?: {
    total?: number;
    running?: number;
    sleeping?: number;
    zombie?: number;
  };
  swap?: { totalBytes?: number; usedBytes?: number };
  processes?: ProcessRow[];
}

export interface TimedPoint {
  t: number;
  charging?: boolean;
}

export interface SocHistory {
  history?: (TimedPoint & {
    soc: number;
    kwh?: number;
    range?: number;
    soh?: number;
  })[];
  stats?: {
    currentSoc?: number;
    minSoc?: number;
    maxSoc?: number;
    avgSoc?: number;
    chargingSessions?: number;
  };
}

export interface BatteryReport {
  current?: {
    voltage12v?: number;
    soh?: number;
    estimatedCapacityKwh?: number;
    tempHigh?: number;
    tempLow?: number;
    tempDelta?: number;
    /** NORMAL, WARNING or CRITICAL. */
    thermalStatus?: string;
  };
  voltageHistory?: (TimedPoint & { voltage: number })[];
  thermalHistory?: (TimedPoint & {
    high?: number | null;
    low?: number | null;
    avg?: number | null;
  })[];
  voltageStats?: { min?: number; max?: number; avg?: number };
}

/** Each value only when the car reports it. */
export interface CellReport {
  cellVoltMin?: number;
  cellVoltMax?: number;
  packVolt?: number;
  tempAvg?: number;
}

/** In bytes. */
export interface DataUsageDay {
  /** yyyy-MM-dd */
  date: string;
  wifi: number;
  mobile: number;
  other: number;
  total: number;
}

export interface DataUsage {
  enabled?: boolean;
  /** false: this head unit can't count data by app. */
  available?: boolean;
  days?: DataUsageDay[];
  total?: number;
  totalWifi?: number;
  totalMobile?: number;
  totalApp?: number;
  totalSystem?: number;
}

interface Outcome {
  success?: boolean;
  error?: string | null;
}

export const performanceApi = {
  batteryHealth: (signal?: AbortSignal) =>
    apiGet<BatteryHealth>('/api/performance/soh', signal),
  /** null goes back to what the car detects. */
  setNominal: (nominalKwh: number | null, signal?: AbortSignal) =>
    apiRaw<Outcome>('/api/performance/soh/nominal', {
      method: 'POST',
      body: { nominalKwh },
      signal,
    }),
  resetBatteryHealth: (signal?: AbortSignal) =>
    apiRaw<Outcome>('/api/performance/soh/reset', {
      method: 'POST',
      body: {},
      signal,
    }),
  /** Deletes the chosen data; the reply and its status, so a failure can say why. */
  reset: (categories: ResetCategory[]) =>
    apiRaw<ResetReply>('/api/performance/reset', {
      method: 'POST',
      body: { categories },
    }),
  /** Measuring runs only while someone is connected and keeps sending heartbeats. */
  connect: (clientId: string) =>
    apiPost('/api/performance/connect', { clientId }),
  heartbeat: (clientId: string) =>
    apiPost('/api/performance/heartbeat', { clientId }),
  disconnect: (clientId: string) =>
    apiPost('/api/performance/disconnect', { clientId }),
  now: () => apiGet<PerfSnapshot>('/api/performance'),
  top: () => apiGet<TopSnapshot>('/api/performance/top?limit=14'),
  socHistory: (hours: number) =>
    apiGet<SocHistory>(`/api/performance/soc/full?hours=${hours}&points=300`),
  battery: (hours: number) =>
    apiGet<BatteryReport>(`/api/performance/battery?hours=${hours}&points=300`),
  cells: () => apiGet<CellReport>('/api/performance/hv-cells'),
  dataUsage: (days: number) =>
    apiGet<DataUsage>(`/api/performance/data-usage?days=${days}`),
  setDataUsage: (enabled: boolean) =>
    apiPost('/api/performance/data-usage/toggle', { enabled }),
};
