// Shared: the Storage page's calls (storage.js): where each category saves and its limit, volume space,
// the factory dashcam clean-up, SD card formatting and trip recovery.
import { apiRaw } from '@api/client';

export type StorageType = 'INTERNAL' | 'SD_CARD' | 'USB';

/** One volume's combined-limit figures (StorageBudget on the daemon). */
export interface BudgetVolume {
  storageType?: string;
  label?: string;
  categories?: string[];
  categoryLimitsMb?: (number | null)[];
  categoryFollows?: { category?: string; followsVolumeOf?: string }[];
  measuredCategories?: string[];
  configuredMb: number;
  measuredConfiguredMb?: number | null;
  usableMb: number;
  reachableMb: number;
  measurable?: boolean;
  capacityKnown?: boolean;
  overCapacity?: boolean;
  overReachable?: boolean;
}

export interface SettingsStorageReply {
  success?: boolean;
  error?: string;
  code?: string;
  /** Restarts the head unit when the card reader hangs; only offered where that helps. */
  sdStuckRestart?: boolean;
  sdStuckRestartSupported?: boolean;
  surveillanceStorageType?: StorageType;
  surveillanceLimitMb?: number;
  surveillanceStorageTypeActive?: StorageType;
  surveillancePath?: string;
  recordingsStorageType?: StorageType;
  recordingsLimitMb?: number;
  recordingsStorageTypeActive?: StorageType;
  recordingsPath?: string;
  recordingsEffectiveLimitMb?: number;
  sdCardAvailable?: boolean;
  sdCardPath?: string;
  sdCardFreeSpace?: number;
  sdCardTotalSpace?: number;
  usbAvailable?: boolean;
  usbFreeSpace?: number;
  usbTotalSpace?: number;
  internalFreeSpace?: number;
  internalTotalSpace?: number;
  maxLimitMb?: number;
  maxLimitMbSdCard?: number;
  maxLimitMbUsb?: number;
  storageBudget?: BudgetVolume[];
  cleanup?: {
    surveillanceToDelete?: string;
    surveillanceFilesEstimate?: number;
    recordingsToDelete?: string;
    recordingsFilesEstimate?: number;
  };
}

export interface TripStorage {
  storageType?: StorageType;
  limitMb?: number;
  usedMb?: number | string;
  usedUnit?: string;
  tripsCount?: number;
  storagePath?: string;
  sdCardAvailable?: boolean;
  usbAvailable?: boolean;
  sdCardFreeSpace?: number;
  sdCardTotalSpace?: number;
  usbFreeSpace?: number;
  usbTotalSpace?: number;
  maxLimitMb?: number;
  maxLimitMbInternal?: number;
  maxLimitMbSdCard?: number;
  maxLimitMbUsb?: number;
  storageBudget?: BudgetVolume[];
}

interface TripStorageWrite {
  success?: boolean;
  error?: string;
  appliedType?: StorageType;
  appliedLimitMb?: number;
  rejected?: { field: string }[];
}

interface StatsReply {
  success?: boolean;
  indexUnavailable?: boolean;
  byType?: Record<string, { bytes?: number; bytesFormatted?: string }>;
  sentrySize?: number;
  sentrySizeFormatted?: string;
  normalSize?: number;
  proximitySize?: number;
  replaySize?: number;
  /** Bytes per place and type, when asked for. */
  byVolume?: Partial<Record<StorageType, Record<string, number>>>;
  indexState?: { warming?: boolean; done?: number; total?: number };
}

export interface CdrReply {
  success?: boolean;
  error?: string;
  cleanupEnabled?: boolean;
  reservedSpaceMb?: number;
  protectedHours?: number;
  minFilesKeep?: number;
  cdrPath?: string;
  cdrUsage?: number;
  cdrUsageFormatted?: string;
  cdrFileCount?: number;
  cdrProtectedFormatted?: string;
  cdrDeletableFormatted?: string;
  totalBytesFreedFormatted?: string;
  totalFilesDeleted?: number;
  monitoringActive?: boolean;
  lastCleanupTime?: number;
  recommendAutoCleanup?: boolean;
  /** Saving to the SD card also turns this clean-up on. */
  sdTurnsCleanupOn?: boolean;
  filesDeleted?: number;
  freedFormatted?: string;
}

export interface FormatTarget {
  success?: boolean;
  reasonCode?: string;
  code?: string;
  error?: string;
  identityVerifiable?: boolean;
  uuid?: string;
  label?: string;
  identityToken?: string;
  capacityBytes?: number;
  usedBytes?: number;
}

interface FormatJob {
  success?: boolean;
  reasonCode?: string;
  code?: string;
  error?: string;
  jobId?: string;
  state?: 'running' | 'recovering' | 'succeeded' | 'failed' | string;
}

interface RecoverReply {
  success?: boolean;
  done?: boolean;
  error?: string;
  message?: string;
  recovered?: number;
}

const get = <T>(path: string) => apiRaw<T>(path);
const post = <T>(path: string, body: unknown = {}) =>
  apiRaw<T>(path, { method: 'POST', body });

export const storageApi = {
  settings: () => get<SettingsStorageReply>('/api/settings/storage'),
  saveSettings: (body: object) =>
    post<SettingsStorageReply>('/api/settings/storage', body),
  trips: () => get<{ storage?: TripStorage }>('/api/trips/storage'),
  saveTrips: (body: object) =>
    post<TripStorageWrite>('/api/trips/storage', body),
  survConfig: () =>
    get<{
      success?: boolean;
      config?: {
        keepUsbPowerOnAccOff?: boolean;
        keepUsbPowerControl?: string;
        enabled?: boolean;
        operatingMode?: string;
      };
    }>('/api/surveillance/config'),
  stats: (volumes: boolean) =>
    get<StatsReply>(`/api/recordings/stats${volumes ? '?volumes=1' : ''}`),
  cdr: () => get<CdrReply>('/api/storage/external'),
  saveCdr: (body: object) =>
    post<CdrReply>('/api/storage/external/config', body),
  cleanCdr: () => post<CdrReply>('/api/storage/external/cleanup'),
  formatTarget: () => get<FormatTarget>('/api/storage/external/format/target'),
  formatStatus: () => get<FormatJob>('/api/storage/external/format/status'),
  format: (body: object) =>
    post<FormatJob>('/api/storage/external/format', body),
  recover: () => post<RecoverReply>('/api/trips/recover'),
  recoverStatus: () => get<RecoverReply>('/api/trips/recover/status'),
};
