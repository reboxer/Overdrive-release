// Shared: Trip Briefing's words for places, days and routines.
import i18next from 'i18next';
import {
  NAV_APPS,
  type BriefingPlace,
  type BriefingRoutine,
  type NavApp,
} from '@api/endpoints/tripBriefing';
import { tr } from '@i18n/useT';

export const NAME_MAX = 40;

export const bt = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`trip_briefing.${key}`, vars);

export interface Point {
  lat: number;
  lng: number;
}

/** One of the apps it knows, or null. */
export const navApp = (app: unknown): NavApp | null =>
  NAV_APPS.find(a => a === app) ?? null;

export const appName = (app: unknown) =>
  bt(`app_${navApp(app) ?? 'overdrive'}`);

export const isUnnamed = (p?: BriefingPlace) => !p?.role && !p?.label;

export const placeName = (p?: BriefingPlace) =>
  p?.role === 'HOME'
    ? bt('home')
    : p?.role === 'WORK'
    ? bt('work')
    : p?.label || bt('unnamed');

const point = (lat: unknown, lng: unknown): Point | null => {
  if (lat == null || lng == null) return null;
  const p = { lat: Number(lat), lng: Number(lng) };
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null;
};

/** Where a routine starts or ends; its id has both. */
export function endOf(r: BriefingRoutine, which: 'from' | 'to'): Point | null {
  const direct = point(r[which]?.lat, r[which]?.lng);
  if (direct) return direct;
  const m =
    /^(-?[\d.]+),(-?[\d.]+)>(-?[\d.]+),(-?[\d.]+)(?::|$)/.exec(r.id) ?? [];
  return which === 'from' ? point(m[1], m[2]) : point(m[3], m[4]);
}

/** Within 150 m. */
export function near(a: Point | null, b: Point | null): boolean {
  if (!a || !b) return false;
  const lat = (a.lat - b.lat) * 111320;
  const lng = (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return lat * lat + lng * lng < 150 * 150;
}

/** "Weekdays · usually 08:05". */
export function whenText(r: BriefingRoutine): string {
  const day = bt(r.dayType === 'WEEKEND' ? 'weekends' : 'weekdays');
  const m = /^(\d{1,2}):(\d{2})/.exec(r.time ?? '');
  if (!m) return day;
  const time = new Date(2000, 0, 1, +m[1], +m[2]).toLocaleTimeString(
    i18next.language,
    { hour: '2-digit', minute: '2-digit' },
  );
  return `${day} · ${bt('usually', { time })}`;
}

/** The busiest routine that touches a place without a name, to tell such places apart. */
export function contextOf(at: Point, routines: BriefingRoutine[]): string {
  let best: { routine: BriefingRoutine; arriving: boolean } | null = null;
  for (const routine of routines) {
    if (best && (routine.trips ?? 0) <= (best.routine.trips ?? 0)) continue;
    if (near(endOf(routine, 'to'), at)) best = { routine, arriving: true };
    else if (near(endOf(routine, 'from'), at))
      best = { routine, arriving: false };
  }
  if (!best)
    return bt('near', { lat: at.lat.toFixed(4), lng: at.lng.toFixed(4) });
  const { routine, arriving } = best;
  const place = arriving
    ? bt('from_place', { place: placeName(routine.from) })
    : bt('to_place', { place: placeName(routine.to) });
  return `${place} · ${whenText(routine)}`;
}

/** The car takes 1 to 40 characters, none of them control characters; '' when nothing visible is left. */
export function cleanName(typed: string): string {
  const name = [...typed.replace(/[\p{Cc}\s]+/gu, ' ').trim()]
    .slice(0, NAME_MAX)
    .join('')
    .trimEnd();
  return /[^\s\p{Cf}\p{M}\u115f\u1160\u3164\uffa0]/u.test(name) ? name : '';
}

export const number = (n: number) => n.toLocaleString(i18next.language);
