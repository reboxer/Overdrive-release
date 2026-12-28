// Car: what the recordings list is narrowed to (RecordingLibraryFilterState).
import type { ActorKind, Query } from '@api/endpoints/recordings';
import { sessionId } from '@lib/clip';

export type Segment = 'all' | 'dashcam' | 'replays' | 'surveillance';
type Severity = 'ALERT' | 'CRITICAL';
type DriveType = 'normal' | 'proximity';
type Storage = 'INTERNAL' | 'SD_CARD' | 'USB';

export interface Filters {
  segment: Segment;
  /** A day as 2026-12-23, or null for all days. */
  date: string | null;
  types: DriveType[];
  actors: ActorKind[];
  severities: Severity[];
  place: string | null;
  parking: string | null;
  storage: Storage[];
  search: string;
}

/** Everything but the segment and the day, which Reset keeps. */
export const CLEAR = {
  types: [],
  actors: [],
  severities: [],
  place: null,
  parking: null,
  storage: [],
  search: '',
} satisfies Partial<Filters>;

export const START: Filters = { segment: 'all', date: null, ...CLEAR };

export const toggled = <T>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter(x => x !== item) : [...list, item];

function typeOf(f: Filters): string | undefined {
  if (f.segment === 'surveillance') return 'sentry';
  if (f.segment === 'replays') return 'replay';
  if (f.segment === 'all') return undefined;
  if (f.types.length !== 1) return 'normal,oemDashcam,proximity';
  return f.types[0] === 'normal' ? 'normal,oemDashcam' : 'proximity';
}

/** place narrows places too, so their list is asked for without it. */
export function queryOf(f: Filters, withPlace = true): Query {
  const watching = f.segment === 'surveillance';
  return {
    type: typeOf(f),
    date: f.date ?? undefined,
    class: watching ? f.actors.join(',') : undefined,
    severity: watching ? f.severities.join(',') : undefined,
    storage: f.storage.join(','),
    parkingSessionId: f.parking ?? undefined,
    placeContains: f.search.trim() || undefined,
    place: withPlace ? f.place ?? undefined : undefined,
  };
}

/** How many filters are on, for the button's badge. */
export function countFilters(f: Filters): number {
  const watching = f.segment === 'surveillance';
  return (
    (f.segment === 'dashcam' && f.types.length === 1 ? 1 : 0) +
    (watching ? f.actors.length + f.severities.length : 0) +
    (f.place ? 1 : 0) +
    (f.parking ? 1 : 0) +
    f.storage.length +
    (f.search.trim() ? 1 : 0)
  );
}

/** The filters a link from another page asks for. */
export function linked(params: Record<string, unknown>): Partial<Filters> {
  const kind = params.filter;
  const segment: Segment | undefined =
    kind === 'sentry'
      ? 'surveillance'
      : kind === 'proximity' || kind === 'normal'
      ? 'dashcam'
      : kind === 'replay'
      ? 'replays'
      : undefined;
  return {
    ...(segment ? { segment } : {}),
    ...(kind === 'proximity' ? { types: ['proximity'] } : {}),
    parking: sessionId(params.parkingSessionId),
  };
}
