// Shared: which location tariff a charge belongs to, as the car decides it (TariffManager.resolveInCircle).
import type { ChargingSession, Tariff } from '@api/endpoints/charging';
import { metres } from '@lib/geo';
import { word } from './words';

type Point = { lat: number; lng: number };

/** Where it charged; null without a fix (0,0 means none). */
export function pointOf(s: {
  lat?: number | null;
  lng?: number | null;
}): Point | null {
  if (s.lat == null || s.lng == null || (s.lat === 0 && s.lng === 0))
    return null;
  return { lat: s.lat, lng: s.lng };
}

const between = (a: Point, b: Point) => metres([a.lat, a.lng], [b.lat, b.lng]);

/** DC uses its own rate when there is one. */
const rateFor = (t: Tariff, dc: boolean) =>
  dc && t.dcRate > 0 ? t.dcRate : t.acRate;

/** The tariff whose circle holds the charge, or null. */
export function ownerOf(
  s: ChargingSession,
  tariffs: Tariff[],
): Tariff['id'] | null {
  const at = pointOf(s);
  if (!at) return null;
  // The one that priced it wins, but only inside its own circle: a default prices charges anywhere.
  const priced = tariffs.find(t => t.id === s.tariffId);
  if (priced && between(at, priced) <= priced.radiusM) return priced.id;
  const near = tariffs
    .filter(t => t.enabled !== false && rateFor(t, s.isDc === true) > 0)
    .map(t => ({ t, d: between(at, t) }))
    .filter(x => x.d <= x.t.radiusM)
    .sort((a, b) => a.t.radiusM - b.t.radiusM || a.d - b.d);
  return near[0]?.t.id ?? null;
}

export const tariffName = (t: Tariff) =>
  t.label || word('charge.tariff_unnamed');
