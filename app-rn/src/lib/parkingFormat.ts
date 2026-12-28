// Shared: how a parking session reads on screen (parking.js).
import type { ParkingSession } from '@api/endpoints/parking';
import { tr } from '@i18n/useT';
import { two } from './values';

const MIN = 60000;

/** "45m", "3h 05m", "2d 4h". Units that aren't the plain letter get a space. */
function span(ms: number): string {
  const unit = (key: string, letter: string) => {
    const label = tr(`vehicle.${key}_compact`);
    return label === letter ? letter : ` ${label}`;
  };
  const mins = Math.max(0, Math.floor(ms / MIN));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h >= 48)
    return `${Math.floor(h / 24)}${unit('day', 'd')} ${h % 24}${unit(
      'hour',
      'h',
    )}`;
  return h > 0
    ? `${h}${unit('hour', 'h')} ${two(m)}${unit('minute', 'm')}`
    : `${m}${unit('minute', 'm')}`;
}

export const parkedFor = (s: ParkingSession) =>
  span((s.endedMs || Date.now()) - s.startedMs);

export function mapsUrl(s: ParkingSession): string | null {
  const { lat, lng } = s.gps ?? {};
  return lat != null && lng != null
    ? `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`
    : null;
}

/** The safe zone, else the address, else the coordinates. */
export function placeOf(s: ParkingSession): string {
  const named = s.safeZone || s.place?.short || s.place?.displayName;
  if (named) return named;
  const { lat, lng } = s.gps ?? {};
  return lat != null && lng != null
    ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
    : tr('parking.unknown_place');
}

/** "Level 2 · Zone B · Bay 14" from what the cameras read on the car park's signs; '' when nothing was. */
export function levelOf(s: ParkingSession): string {
  const { level = '', zone, bay, label = '', found } = s.signage ?? {};
  if (!found) return '';
  const parts: string[] = [];
  const floor = /^Level (\d+)$/.exec(level);
  const basement = /^B(\d+)$/.exec(level);
  if (floor) parts.push(tr('parking.signage_level', { n: floor[1] }));
  else if (level === 'Roof') parts.push(tr('parking.signage_roof'));
  else if (level === 'G') parts.push(tr('parking.signage_ground'));
  else if (basement)
    parts.push(tr('parking.signage_basement', { n: basement[1] }));
  else if (level) parts.push(level);
  if (zone) parts.push(tr('parking.signage_zone', { zone }));
  if (bay) parts.push(tr('parking.signage_bay', { bay }));
  return parts.join(' · ') || label;
}

export const gpsQuality = (s: ParkingSession) => s.gps?.quality || 'UNKNOWN';
export const gpsText = (s: ParkingSession) =>
  tr(`parking.gps_${gpsQuality(s).toLowerCase()}`);
/** With the radius when the fix is a rough one. */
export function gpsTextLong(s: ParkingSession): string {
  const accuracy = s.gps?.accuracy ?? 0;
  return gpsQuality(s) !== 'UNKNOWN' && accuracy >= 100
    ? `${gpsText(s)} (±${Math.round(accuracy)} m)`
    : gpsText(s);
}

export const sentryText = (s: ParkingSession) =>
  tr(`parking.sentry_${s.sentryState || 'unknown'}`);

const signed = (v: number, digits: number) =>
  `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`;

/** "−0.42 kWh · −1.0% SoC"; '' when nothing measurable changed. "≈" marks an estimate. */
export function energyText(s: ParkingSession): string {
  const e = s.energy;
  if (!e?.measurable) return '';
  const parts: string[] = [];
  if (e.kwh != null)
    parts.push(`${e.source === 'soc' ? '≈' : ''}${signed(e.kwh, 2)} kWh`);
  // Most cars report whole percents: a real draw with a flat gauge must not read "−0.0%".
  if (e.socDelta != null && Math.abs(e.socDelta) >= 0.5)
    parts.push(`${signed(e.socDelta, 1)}% SoC`);
  return parts.join(' · ');
}

export const energyLabel = (s: ParkingSession) =>
  tr(s.energy?.charged ? 'parking.soc_charged' : 'parking.energy_used');
