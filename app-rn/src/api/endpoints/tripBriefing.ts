// Shared: /api/briefing calls. Every change answers with the whole state.
import { apiRaw } from '@api/client';

const API = '/api/briefing';

export const NAV_APPS = ['overdrive', 'waze', 'gmaps', 'car'] as const;
export type NavApp = (typeof NAV_APPS)[number];

export interface BriefingSettings {
  enabled: boolean;
  voice: boolean;
  extras: boolean;
  onlineExtras: boolean;
  defaultApp: NavApp;
}

export interface BriefingPlace {
  label?: string | null;
  role?: 'HOME' | 'WORK' | null;
  lat?: number;
  lng?: number;
}

interface Score {
  offers?: number;
  correct?: number;
}

export interface BriefingRoutine {
  /** "<lat>,<lng>><lat>,<lng>:DAYTYPE". */
  id: string;
  from?: BriefingPlace;
  to?: BriefingPlace;
  dayType?: 'WEEKDAY' | 'WEEKEND';
  time?: string;
  trips?: number;
  hidden?: boolean;
  pausedUntil?: number | null;
  app?: string | null;
  score?: Score | null;
}

export interface Briefing {
  settings: Partial<BriefingSettings>;
  routines?: BriefingRoutine[];
  unnamed?: { lat: number; lng: number; trips?: number }[];
  selfTest?:
    | (Score & {
        trips?: number;
        firstOfferDay?: number | null;
        routines?: (Score & { id?: string; routineId?: string })[];
      })
    | null;
  learnedMs?: number;
  /** false: the car is still reading its trips. */
  ready?: boolean;
  trips?: number;
}

export class BriefingError extends Error {
  /** 0: no answer. */
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

/** null: accepted, but the answer isn't there yet. */
async function call(path: string, body?: unknown): Promise<Briefing | null> {
  const { ok, status, data } = await apiRaw<
    Briefing & { ok?: boolean; error?: string }
  >(API + path, { method: body === undefined ? 'GET' : 'POST', body });
  if (!ok || !data || data.ok === false || data.error)
    throw new BriefingError(status);
  return data.settings ? data : null;
}

export async function getBriefing(): Promise<Briefing> {
  const data = await call('');
  if (!data) throw new BriefingError(0);
  return data;
}

export type BriefingChange =
  | ['/settings', Partial<BriefingSettings>]
  | [
      '/routine',
      { id: string; hidden?: boolean; app?: string | null; paused?: false },
    ]
  | ['/place', { lat: number; lng: number; name?: string; remove?: true }]
  | ['/forget', object];

export const changeBriefing = async (change: BriefingChange) =>
  (await call(change[0], change[1])) ?? getBriefing();

/** null: still learning; a newer learnedMs tells when it is done. */
export const learnFromTrips = () => call('/learn', {});
