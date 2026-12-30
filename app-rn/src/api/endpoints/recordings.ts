// Shared: /api calls for recordings and events.
import { apiChange, apiGet, apiRaw } from '@api/client';
import { within } from '@api/within';

type ClipType = 'normal' | 'sentry' | 'proximity' | 'oemDashcam' | 'replay';
export type ActorKind = 'person' | 'vehicle' | 'bike' | 'animal';
export const ACTORS: ActorKind[] = ['person', 'vehicle', 'bike', 'animal'];

export interface Clip {
  /** Missing on a clip the index doesn't know yet. */
  id?: string;
  filename: string;
  path?: string;
  type: ClipType;
  storage?: string;
  cameraId?: number;
  timestamp: number;
  size: number;
  mp4Mtime?: number;
  watched?: boolean;
  date?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  heroThumbnailUrl?: string;
  eventUrl?: string;
  deleteUrl?: string;
  peakSeverity?: string;
  peakProximity?: string;
  personCount?: number;
  vehicleCount?: number;
  bikeCount?: number;
  animalCount?: number;
  actors?: { class: string }[];
  place?: { short?: string; medium?: string; displayName?: string };
  /** 1 the car's own deterrent, 2 the screen's. */
  deterrentFlags?: number;
  cloudDeterrentActions?: Record<string, number>;
  bucketLabel?: string;
  /** "0:42", once the car has read it. */
  duration?: string;
  start?: number;
  end?: number;
  /** An event's windshield videos; its own is the 360° one. */
  partners?: Clip[];
  /** Bytes of all of them. */
  eventSize?: number;
  /** On a partner: how much later than the 360° video it starts. */
  offsetMs?: number;
  /** It runs into the next event, which would lose its start with it. */
  overlapsNext?: boolean;
  /** A windshield video that joins its event in a moment. */
  pairPending?: boolean;
}

/** One row per video, or per moment with its windshield videos inside. */
export type Group = 'video' | 'event';

export interface ClipPage {
  success?: boolean;
  recordings: Clip[];
  totalCount: number;
  totalPages: number;
  page: number;
  /** The index is being built: nothing to list yet. */
  warming?: boolean;
  progress?: { done: number; total: number };
  reconciling?: boolean;
  retryAfterMs?: number;
  indexUnavailable?: boolean;
  /** How it is listed; not always as asked. */
  group?: Group;
  /** Missing while the car can't tell. */
  hasDashcamClips?: boolean;
}

export interface Place {
  key: string;
  label: string;
  count: number;
}

export interface LibraryStats {
  normalCount?: number;
  sentryCount?: number;
  proximityCount?: number;
  oemDashcamCount?: number;
  replayCount?: number;
  totalCount?: number;
  totalSize?: number;
  totalSpace?: number;
  totalTodayCount?: number;
  indexState?: { warming?: boolean; done?: number; total?: number };
  indexUnavailable?: boolean;
  hasDashcamClips?: boolean;
}

/** What a clip's event file says: when things happened, and how its picture is laid out. */
export interface Sidecar {
  layout?: string;
  durationMs?: number;
  preRecordMs?: number;
  requestedPreRecordMs?: number;
  events?: { start: number; end: number; type: string; maxConf?: number }[];
  stats?: Record<string, number>;
  deterrents?: { type: string; tMs: number }[];
  /** Recorded as the lens saw it (raw), and how to straighten it. */
  lens?: {
    raw?: boolean;
    model?: string;
    aspect?: number;
    strip?: number;
    frame?: { height?: number };
  };
  /** Where each camera is in the picture, for the dashcam view. */
  grid?: {
    v?: number;
    frame?: { width?: number; height?: number };
    tiles?: string[];
    aspect?: number;
    strip?: number;
    raw?: boolean;
    dashcam?: { split?: number; cells?: string[] };
  };
}

export interface SafeKeepState {
  state?: string;
  /** Percent sent. */
  progress?: number;
  locked?: boolean;
  link?: string;
  /** Why it waits, and why it failed: codes. */
  reason?: string;
  errorClass?: string;
}

/** How a saved video looks: all cameras, one of them, or the windshield over the others. */
export type SaveLayout = 'grid' | 'camera' | 'dashcam';
export const TILES = ['front', 'right', 'rear', 'left'] as const;
export interface SaveRequest {
  /** One clip, or several to join. */
  id?: string;
  ids?: string[];
  layout: SaveLayout;
  audio: boolean;
  camera?: string;
  /** Part of a clip: which version of the file, and from where to where. */
  fp?: string;
  startMs?: number;
  endMs?: number;
}

/** A video the car is putting together. */
export interface JoinJob {
  /** Missing when several were joined. */
  sourceId?: string;
  layout?: SaveLayout;
  state?: string;
  /** 0 to 1. */
  progress?: number;
  paused?: boolean;
  videoUrl?: string;
  note?: string;
  code?: string;
}

export type Query = Record<string, string | number | undefined>;

const text = (q: Query) =>
  Object.entries(q)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');

/** The index being down is an answer too, with its own retry time; anything else unreadable throws. */
async function page(q: Query, signal?: AbortSignal): Promise<ClipPage> {
  const path = `/api/recordings?${text(q)}`;
  const r = await apiRaw<ClipPage>(path, { signal });
  if (r.data?.indexUnavailable) return { ...EMPTY, ...r.data };
  if (!r.ok || !r.data || r.data.success === false)
    throw new Error(`${path}: HTTP ${r.status}`);
  return { ...EMPTY, ...r.data };
}

const EMPTY: ClipPage = {
  recordings: [],
  totalCount: 0,
  totalPages: 1,
  page: 1,
};

export const recordingsApi = {
  page,
  places: (q: Query, signal?: AbortSignal) =>
    apiGet<{ places?: Place[] }>(
      `/api/recordings/places?${text(q)}`,
      signal,
    ).then(r => r.places ?? []),
  dates: () =>
    apiGet<{ dates?: { date: string; count: number; hasSentry?: boolean }[] }>(
      '/api/recordings/dates',
    ).then(r => r.dates ?? []),
  /** Null while the index is down. */
  stats: async (signal?: AbortSignal): Promise<LibraryStats | null> => {
    const r = await apiRaw<LibraryStats>('/api/recordings/stats', { signal });
    if (r.data?.indexUnavailable) return null;
    if (!r.ok || !r.data) throw new Error(`stats: HTTP ${r.status}`);
    return r.data;
  },
  sidecar: async (clip: Clip, signal?: AbortSignal): Promise<Sidecar> => {
    const url =
      clip.eventUrl ?? `/api/events/${encodeURIComponent(clip.filename)}`;
    return apiGet<Sidecar>(url, signal);
  },
  remove: (clip: Clip) =>
    apiChange(
      'DELETE',
      clip.deleteUrl ?? `/api/recordings/${encodeURIComponent(clip.filename)}`,
    ),
  removeMany: (clips: Clip[]) =>
    apiChange<{ deleted: number; failed: number }>(
      'POST',
      '/api/recordings/batch-delete',
      {
        ids: clips.flatMap(c => (c.id ? [c.id] : [])),
        filenames: clips.flatMap(c => (c.id ? [] : [c.filename])),
      },
    ),
  watched: (clip: Clip) =>
    apiChange('POST', `/api/recordings/id/${clip.id}/watched`, {
      sizeBytes: clip.size,
      mp4Mtime: clip.mp4Mtime,
    }),
  /** Each event's 360° video, then the windshield videos listed. */
  removeEvents: (ids: string[], partnerIds: string[]) =>
    apiChange<{
      deleted: number;
      gone: number;
      failed: number;
      partial: number;
      results: { status?: string }[];
    }>('POST', '/api/recordings/delete-events', { ids, partnerIds }),
  /** The clip before or after one, or the next unwatched one. */
  adjacent: (q: Query) =>
    apiGet<{ status?: string; recording?: Clip | null; page?: number }>(
      `/api/recordings/adjacent?${text(q)}`,
    ),
  /** How strongly lenses are straightened, 0 to 100. */
  lensStrength: () =>
    apiGet<{ config?: { recording?: { rectifyStrength?: number } } }>(
      '/api/settings/unified',
    ).then(r => Number(r.config?.recording?.rectifyStrength) || 0),
  /** Whether windshield and 360° clips play as one picture; the car's own player follows it too. */
  dashcamView: () =>
    apiGet<{ config?: { recordings?: { dashcamViewDefault?: boolean } } }>(
      '/api/settings/unified',
    ).then(r => r.config?.recordings?.dashcamViewDefault),
  setDashcamView: (on: boolean) =>
    apiChange('POST', '/api/settings/unified', {
      section: 'recordings',
      data: { dashcamViewDefault: on },
    }),
  listSettings: async (): Promise<{ group: Group; advanced: boolean }> => {
    const r = await apiGet<{
      config?: {
        recordings?: { listGroupBy?: string; listAdvanced?: boolean };
      };
    }>('/api/settings/unified');
    const saved = r.config?.recordings;
    return {
      group: saved?.listGroupBy === 'event' ? 'event' : 'video',
      advanced: saved?.listAdvanced === true,
    };
  },
  setListGroup: (group: Group) =>
    apiChange('POST', '/api/settings/unified', {
      section: 'recordings',
      data: { listGroupBy: group },
    }),
  inflight: (filename: string) =>
    apiGet<{ inflight?: boolean }>(
      `/api/recordings/inflight/${encodeURIComponent(filename)}`,
    ).then(r => r.inflight === true),

  /** The clips a windshield recording can be joined to, or one camera cut from; capped: only the first five minutes. */
  joinable: (ids: string[]) =>
    apiGet<{ ids?: string[]; camera?: string[]; capped?: string[] }>(
      `/api/recordings/dashcam-view/available?ids=${ids.join(',')}`,
    ),
  joinJob: () =>
    apiGet<{ job?: JoinJob | null }>(
      '/api/recordings/dashcam-view/export',
    ).then(r => r.job ?? null),
  /** The reply says why it can't start (code). */
  join: (request: SaveRequest) =>
    apiRaw<{ success?: boolean; code?: string; job?: JoinJob }>(
      `/api/recordings/dashcam-view/${request.fp ? 'excerpt' : 'export'}`,
      { method: 'POST', body: request },
    ),
  cancelJoin: () =>
    apiChange('POST', '/api/recordings/dashcam-view/cancel', {}),

  /** The pack's id, or null when it wasn't made. Writing one can take a minute or two. */
  createPack: async (recordingId: string): Promise<string | null> => {
    const body = { recordingId };
    const r = await within(120000, signal =>
      apiChange<{ id: string }>('POST', '/api/genai/incidents', body, signal),
    );
    return r.success && PACK_ID.test(r.id ?? '') ? r.id ?? null : null;
  },

  safeKeepOn: () =>
    apiGet<{
      enabled?: boolean;
      destinations?: unknown[];
      network?: { metered?: boolean };
    }>('/api/safekeep/status').then(s => ({
      on: s.enabled === true && (s.destinations ?? []).length > 0,
      metered: s.network?.metered === true,
    })),
  safeKeepStates: async (
    files: string[],
  ): Promise<Record<string, SafeKeepState>> => {
    const r = await apiChange<{ states: Record<string, SafeKeepState> }>(
      'POST',
      '/api/safekeep/clips',
      { files: files.slice(0, 200) },
    );
    return r.states ?? {};
  },
  safeKeepUpload: (file: string, mobileOk = false) =>
    apiChange<{ message: string }>('POST', '/api/safekeep/upload', {
      file,
      mobileOk,
    }),
  /** The same for one of many. `off`: SafeKeep was turned off meanwhile. */
  safeKeepQueue: (file: string) =>
    apiRaw<{ success?: boolean; message?: string; error?: string }>(
      '/api/safekeep/upload',
      { method: 'POST', body: { file, mobileOk: false } },
    ).then(r => ({
      ...r.data,
      success: r.ok && r.data?.success === true,
      off: r.status === 409,
    })),
  safeKeepLock: (file: string, locked: boolean) =>
    apiChange<{ message: string }>('POST', '/api/safekeep/lock', {
      file,
      locked,
    }),
  /** An event's videos: all are locked or none. Without room for all, fits says which ones it has room for. */
  safeKeepLockAll: (files: string[], locked: boolean) =>
    apiChange<{ message: string; needed: number; fits: string[] }>(
      'POST',
      '/api/safekeep/lock-clips',
      { files, locked },
    ),
};

/** Which version of a clip's file this is; null when the car didn't say. */
export const versionOf = (c: Clip) =>
  c.id && c.size > 0 && Number.isSafeInteger(c.mp4Mtime)
    ? `${c.size}-${c.mp4Mtime}`
    : null;

export const packPath = (id: string) => `/api/genai/incidents/${id}/download`;
const PACK_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
