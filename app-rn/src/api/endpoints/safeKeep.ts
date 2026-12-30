// Shared: /api/safekeep calls. Passwords and keys only go to the car; it never returns them.
import { tr } from '@i18n/useT';
import { apiRaw } from '@api/client';

export type LaneId =
  | 'evidence'
  | 'archive'
  | 'trips'
  | 'tripExports'
  | 'settings';
export type StorageType =
  | 'gdrive'
  | 'onedrive'
  | 'dropbox'
  | 'webdav'
  | 'sftp'
  | 'smb'
  | 's3';
export type Preset =
  | 'wifi_any'
  | 'wifi_home'
  | 'wifi_or_mobile'
  | 'home_charging'
  | 'home_night'
  | 'manual'
  | 'custom';

export interface Condition {
  type: string;
  comparator: string;
  value: string | number;
  variables?: Record<string, string>;
}

export interface Rule {
  preset?: Preset;
  network?: { wifi?: string; mobile?: string };
  vehicle?: string;
  charging?: string;
  /** Minutes of the day; no days means every day. */
  window?: { from: number; to: number; days?: string[] };
  maxMbps?: number;
  advanced?: { logic: string; conditions: Condition[] };
}

/** What one kind of file does: where it goes and when. */
export interface Route {
  lane: LaneId;
  dest?: string[];
  rule?: Rule;
  backfillDays?: number;
  includeSentry?: boolean;
  includeSentryThumbnails?: boolean;
  includeProximity?: boolean;
  includeReplay?: boolean;
  includeOemDashcam?: boolean;
}

export interface Storage {
  id: string;
  name: string;
  type: StorageType;
  enabled?: boolean;
  proxyMode?: string;
  layout?: string;
  accessKeyHint?: string;
  params?: {
    mode?: string;
    url?: string;
    username?: string;
    host?: string;
    port?: number;
    share?: string;
    rootPath?: string;
    provider?: string;
    endpoint?: string;
    region?: string;
    bucket?: string;
    prefix?: string;
    pathStyle?: boolean;
    writeOnly?: boolean;
  };
  username?: string;
  domain?: string;
  /** Without photos, subtitles and timelines. */
  videosOnly?: boolean;
  retention?: {
    eventsDays?: number;
    archiveDays?: number;
    maxQuotaPct?: number;
    settingsKeep?: number;
  };
  encryption?: { mode?: string; recipients?: string[] };
}

export interface Webhook {
  url: string;
  events: string[];
  secret?: string;
}

export interface Limits {
  mobileCapMb?: number;
  mobileResetDay?: number;
  drivingMaxMbps?: number;
  mobileMaxMbps?: number;
  wifiMaxMbps?: number;
  pauseForLiveView?: boolean;
  maxConcurrent?: number;
  parkedMaxMinutes?: number;
  min12vDeci?: number;
  homeSsids?: string[];
  pinMaxGb?: number;
  lockMaxGb?: number;
}

export interface NotifyOn {
  needsAuth?: boolean;
  quota?: boolean;
  mobileCap?: boolean;
  evidenceSaved?: boolean;
}

export interface SafeKeepConfig {
  /** Switched on; the status says whether it runs. */
  enabled?: boolean;
  destinations?: Storage[];
  routes?: Route[];
  limits?: Limits;
  notify?: NotifyOn;
  vehicleName?: string;
  webhooks?: Webhook[];
}

interface Quota {
  used: number;
  total: number;
}

export interface StorageState {
  id: string;
  name?: string;
  state?: string;
  quota?: Quota;
  lastOkAt?: number;
  lastError?: string;
  /** Why it waits, and for how long still. */
  waitReason?: string;
  retryInSeconds?: number;
}

export interface CarNetwork {
  transport?: string;
  ssid?: string;
  phoneHotspot?: boolean;
  route?: string;
}

export interface SafeKeepStatus {
  enabled?: boolean;
  state?: string;
  reason?: string;
  paused?: boolean;
  pausedUntil?: number;
  lastOkAt?: number;
  onOnlyMode?: boolean;
  destinations?: StorageState[];
  current?: {
    name: string;
    dest: string;
    sent: number;
    size: number;
    kbps?: number;
  }[];
  backlog?: Partial<
    Record<LaneId, { count?: number; bytes?: number; failed?: number }>
  >;
  mobile?: {
    capMb?: number;
    usedBytes?: number;
    resetsOn?: string;
    /** The upload record was lost: mobile data waits for the next month. */
    heldAfterRepair?: boolean;
  };
  network?: CarNetwork;
}

export interface Reply {
  success: boolean;
  /** 0 when the car did not answer. */
  httpStatus: number;
  error?: string;
  message?: string;
}

/** Never throws: what went wrong is in the reply. */
async function call<T extends object = object>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<Reply & Partial<T>> {
  try {
    const r = await apiRaw<Partial<T> & { success?: boolean }>(
      `/api/safekeep/${path}`,
      { method, body },
    );
    return {
      ...(r.data ?? ({} as Partial<T>)),
      success: r.ok && !!r.data && r.data.success !== false,
      httpStatus: r.status,
    };
  } catch {
    return {
      success: false,
      httpStatus: 0,
      message: tr('errors.network'),
    } as Reply & Partial<T>;
  }
}

export interface TestResult {
  account?: string;
  quota?: Quota;
  latencyMs?: number;
  route?: string;
  note?: string;
  hostKey?: string;
  hostKeyBlob?: string;
  hostKeyPinned?: boolean;
  hostKeyChanged?: boolean;
}

export interface Link {
  linkId: string;
  /** device: a code to type; paste: a code to bring back; else approve on the page. */
  mode?: string;
  userCode?: string;
  verifyUrl?: string;
}

export interface QueueItem {
  id: number;
  name: string;
  lane: LaneId;
  dest: string;
  size: number;
  sent: number;
  state: string;
  encrypted?: boolean;
  nextAttemptAt?: number;
  errorClass?: string;
  error?: string;
}

export interface DryRun {
  now: CarNetwork & { parked?: boolean; charging?: boolean };
  routes: {
    lane: LaneId;
    destName: string;
    mediaAllowed?: boolean;
    smallAllowed?: boolean;
    reason?: string;
    pendingCount?: number;
    pendingBytes?: number;
  }[];
}

/** A server the car doesn't know, to be sent back with the change once the person trusts it. */
export interface Trust {
  hostKeySha256?: string;
  certSha256?: string;
  changed?: boolean;
}

/** `secrets` holds only what is new. */
export interface StorageChange {
  name?: string;
  enabled?: boolean;
  proxyMode?: string;
  layout?: string;
  videosOnly?: boolean;
  retention?: Storage['retention'];
  encryption?: Storage['encryption'];
  params?: Record<string, unknown>;
  secrets?: Record<string, string>;
}

const post = <T extends object = object>(path: string, body: unknown = {}) =>
  call<T>('POST', path, body);
const enc = encodeURIComponent;

export const safeKeepApi = {
  status: () => call<SafeKeepStatus>('GET', 'status'),
  config: () =>
    call<{
      config: SafeKeepConfig;
      oauthApps: Record<string, boolean>;
    }>('GET', 'config'),
  enable: (enabled: boolean) => post('enable', { enabled }),
  save: (change: SafeKeepConfig) => post('config', change),
  syncNow: () => post('run'),
  /** 0 minutes: until resumed. */
  pause: (minutes: number) => post('pause', { minutes }),
  resume: () => post('resume'),
  dryRun: () => post<DryRun>('dryrun'),

  addStorage: (storage: StorageChange & { type: StorageType }) =>
    post<{ id: string }>('dest/add', storage),
  /** Another server for the same storage; tested before it is kept. */
  reconfigure: (storage: StorageChange & { id: string; trust?: Trust }) =>
    post<{ trust: Trust }>('dest/reconfigure', storage),
  updateStorage: (id: string, change: StorageChange) =>
    post('dest/update', { id, ...change }),
  removeStorage: (id: string) => post('dest/remove', { id }),
  testStorage: (id: string) =>
    post<{ result: TestResult }>('dest/test', { id }),
  certificate: (url: string, proxyMode: string) =>
    post<{ subject: string; sha256: string }>('dest/cert', { url, proxyMode }),
  newKey: () =>
    post<{ identity: string; recipient: string; qr: string }>('keys/generate'),

  startLink: (type: string, params: object) =>
    post<Link>('link/start', { type, params }),
  linkStatus: (id: string) =>
    call<{ state: string; destId: string }>('GET', `link/status?id=${enc(id)}`),
  finishLink: (id: string, code: string) =>
    post<{ destId: string }>('link/finish', { id, code }),
  cancelLink: (id: string) => post('link/cancel', { id }),
  linkQr: (id: string) => `/api/safekeep/link/qr.png?id=${enc(id)}`,

  queue: (state: string) =>
    call<{ items: QueueItem[] }>('GET', `queue?state=${enc(state)}&limit=100`),
  /** Every failed one without an id. */
  retry: (id?: number) =>
    post<{ count: number }>(
      'queue/retry',
      id === undefined ? { all: true } : { id },
    ),
  skip: (id: number) => post('queue/skip', { id }),

  restoreTrips: (dest: string, identity: string) =>
    post<{ found: number; imported: number; failed: number }>('restore/trips', {
      dest,
      identity,
    }),
  settingsBackups: (dest: string) =>
    post<{ files: { ref: string; name: string }[] }>('restore/list', {
      dest,
      what: 'settings',
    }),
  /** Without apply it only checks the backup. */
  restoreSettings: (body: {
    dest: string;
    ref: string;
    name: string;
    identity: string;
    apply: boolean;
  }) =>
    post<{ warnings: string[]; restartRequired: boolean }>(
      'restore/settings',
      body,
    ),
  queuePastTrips: (days: number) => post('backfill/trips', { days }),
};
