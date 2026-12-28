// Browser: the Events page's filters and how the car is asked for them (events.js _recordingFilterParams).
import type { Query } from '@api/endpoints/recordings';

export type TypeFilter = 'all' | 'sentry' | 'normal' | 'proximity' | 'replay';
export const TYPES: TypeFilter[] = [
  'all',
  'sentry',
  'normal',
  'proximity',
  'replay',
];

export interface Filters {
  type: TypeFilter;
  /** A day as 2026-12-07. */
  date: string | null;
  actor: string;
  severity: string;
  proximity: string;
  storage: string;
  place: string;
  /** Typed part of a place's name. */
  search: string;
  parkingSessionId: string;
}

export const NONE: Filters = {
  type: 'all',
  date: null,
  actor: '',
  severity: '',
  proximity: '',
  storage: '',
  place: '',
  search: '',
  parkingSessionId: '',
};

export type Row = 'actor' | 'severity' | 'proximity' | 'storage' | 'place';
export const ROWS: Row[] = [
  'actor',
  'severity',
  'proximity',
  'storage',
  'place',
];

export const queryOf = (f: Filters): Query => ({
  type: f.type === 'all' ? undefined : f.type,
  date: f.date ?? undefined,
  class: f.actor,
  severity: f.severity,
  proximity: f.proximity,
  place: f.place,
  placeContains: f.search,
  storage: f.storage,
  parkingSessionId: f.parkingSessionId,
});

/** What another page's link asks for. */
export function linked(params: Record<string, unknown>): Partial<Filters> {
  const out: Partial<Filters> = {};
  if (TYPES.includes(params.filter as TypeFilter))
    out.type = params.filter as TypeFilter;
  if (typeof params.q === 'string') out.search = params.q.slice(0, 64);
  const session = params.parkingSessionId;
  if (typeof session === 'string') out.parkingSessionId = session.slice(0, 80);
  return out;
}
