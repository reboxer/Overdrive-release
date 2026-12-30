// The recordings timeline (/api/timeline): every clip, what was seen in it and why there is none, by time.
import { getSession, renewSession } from '@platform/auth';
import { apiChange } from '@api/client';
import { BASE_URL } from '@api/transport';

const TIMEOUT = 15000;

export interface Segment {
  id: string | number;
  type: string;
  start: number;
  /** Missing while the clip is still being recorded or read. */
  end: number | null;
  available?: boolean;
  indexing?: boolean;
  storage?: string;
  layout?: string;
  cameras?: string;
  place?: string;
  classes?: string[];
  counts?: Record<string, number>;
  peakSeverity?: string;
  peakConfidence?: number;
  videoUrl?: string;
  thumbUrl?: string;
  eventUrl?: string;
  /** Another one when the file was replaced. */
  fp?: string;
  sizeBytes?: number;
  mp4Mtime?: number;
  /** 'writer': its times are exact. */
  spanSrc?: string;
  watched?: boolean;
}

/** Something seen in a clip (rec). */
export interface Mark {
  rec?: string | number;
  kind: string;
  cam?: string;
  alert?: boolean;
  t0?: number;
  t1?: number;
  conf?: number;
}

interface Stretch {
  sentry?: string;
  id?: string | number;
  start: number;
  end?: number | null;
  kind?: string;
  state?: string;
  type?: string;
  reason?: string;
}

export interface TimelineData {
  segments: Segment[];
  marks: Mark[];
  sessions: Stretch[];
  trips: Stretch[];
  states: Stretch[];
  reaped: Stretch[];
  road: { t: number; kind: string }[];
  live: { since?: number }[];
  truncated?: boolean;
  warming?: boolean;
}

/** The car's clock and zone, in every reply. */
export interface CarClock {
  now?: number;
  tz?: string;
  tzOffsetMin?: number;
}

export interface DayInfo {
  day: string;
  footageMs?: number;
  events?: number;
  alerts?: number;
}

export interface Tagged<T> {
  url: string;
  etag: string | null;
  data: T;
}

/** Null: nothing has changed since `known` was read. */
async function read<T>(
  url: string,
  known?: Tagged<unknown> | null,
): Promise<Tagged<T> | null> {
  const abort = new AbortController();
  // The body counts too, not only the first answer.
  const timer = setTimeout(() => abort.abort(), TIMEOUT);
  try {
    const jwt = await getSession();
    const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
    if (jwt) headers.Authorization = `Bearer ${jwt}`;
    if (known?.etag && known.url === url) headers['If-None-Match'] = known.etag;
    const r = await fetch(BASE_URL + url, {
      headers,
      signal: abort.signal,
    });
    if (r.status === 304) return null;
    if (r.status === 401) {
      clearTimeout(timer);
      await renewSession(jwt, true);
      return read(url, known);
    }
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return { url, etag: r.headers.get('ETag'), data: (await r.json()) as T };
  } finally {
    clearTimeout(timer);
  }
}

export const timelineApi = {
  window: (from: number, to: number, known?: Tagged<unknown> | null) =>
    read<Partial<TimelineData> & CarClock>(
      `/api/timeline?from=${from}&to=${to}`,
      known,
    ),
  days: (from: number, to: number, known?: Tagged<unknown> | null) =>
    read<{ days?: DayInfo[] } & CarClock>(
      `/api/timeline/days?from=${from}&to=${to}`,
      known,
    ),
  watched: (s: Segment) =>
    apiChange(
      'POST',
      `/api/recordings/id/${encodeURIComponent(String(s.id))}/watched`,
      { sizeBytes: s.sizeBytes, mp4Mtime: s.mp4Mtime },
    ),
};
