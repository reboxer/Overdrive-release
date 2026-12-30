// Browser: the values formulas work with, and how they are written.
import { hexOf } from './colour';
import type { Units } from './types';

/** Beyond this, up or down, a number counts as unknown. */
export const MAX_NUMBER = 1e9;

export interface Colour {
  col: number;
}
export const isColour = (v: unknown): v is Colour =>
  v !== null && typeof v === 'object' && 'col' in v;

export const truthy = (v: unknown): boolean =>
  typeof v === 'string' ? v.length > 0 : isColour(v) || Boolean(num(v));
export function num(v: unknown): number | null {
  if (typeof v === 'boolean') return Number(v);
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
/** One of a few words, however it was typed. */
export const wordOf = (v: unknown) =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';
/** Not finite or too large is unknown. */
export const bounded = (v: unknown) =>
  typeof v === 'number' && !(Math.abs(v) <= MAX_NUMBER) ? null : v;

export function sameValue(a: unknown, b: unknown): boolean {
  const x = num(a);
  const y = num(b);
  if (x !== null && y !== null) return x === y;
  if (isColour(a) && isColour(b)) return a.col === b.col;
  return typeof a === 'string' && a === b;
}

/** Rounded away from zero, as the car writes it; toFixed alone gives 1.00 for 1.005. */
export function fixed(x: number, decimals: number): string {
  if (!Number.isFinite(x)) return '–';
  const d = Math.min(9, Math.max(0, Math.trunc(decimals)));
  const scaled = Math.abs(x) * 10 ** d;
  if (scaled >= 9e15) return x.toFixed(d);
  const digits = String(Math.round(scaled)).padStart(d + 1, '0');
  const whole = digits.slice(0, digits.length - d);
  return (x < 0 ? '-' : '') + whole + (d ? `.${digits.slice(-d)}` : '');
}
/** A number's text with the page's decimal mark. */
export const shown = (text: string, mark?: string) =>
  mark ? text.replace('.', mark) : text;

export function textOf(v: unknown): string {
  if (v == null) return '–';
  if (typeof v === 'number')
    return Number.isFinite(v) ? String(Math.round(v)) : '–';
  if (isColour(v)) return hexOf(v.col);
  return typeof v === 'object' ? '–' : String(v);
}

// ── Home Assistant channels: mqtt('name') reads the reading "mqtt:name" ──

export const MQTT_CHANNEL = /^[A-Za-z0-9._-]{1,64}$/;
const PLAIN_NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;
const MAX_PAYLOAD = 64;

/** A channel's last message: a number when it reads as one, else its text, cut short but never inside a character. */
export function mqttValue(raw: unknown): string | number | null {
  if (typeof raw === 'number') return num(raw);
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/\p{Cc}/gu, '').trim();
  if (PLAIN_NUMBER.test(text)) return num(Number(text)) ?? text;
  const cut = text.slice(0, MAX_PAYLOAD).replace(/[\uD800-\uDBFF]$/, '');
  return cut || null;
}

// ── the car's units ──

export const KM_PER_MILE = 1.609344;
export const YARDS_PER_METRE = 1.0936133;
export const FEET_PER_METRE = 3.2808399;
const PSI_PER_KPA = 0.1450377;

const TYRE_WORDS = { kpa: 'kPa', bar: 'bar', psi: 'psi' };
/** What a file's unit words stand for. */
const unitWords = ({ distance, tyre }: Units): Record<string, unknown> => {
  const miles = distance === 'mi';
  return {
    miles,
    dist_unit: miles ? 'mi' : 'km',
    speed_unit: miles ? 'mph' : 'km/h',
    near_unit: miles ? 'yd' : 'm',
    height_unit: miles ? 'ft' : 'm',
    consumption_unit: miles ? 'kWh/100 mi' : 'kWh/100 km',
    tyre_unit: TYRE_WORDS[tyre] ?? TYRE_WORDS.psi,
  };
};
export const unitWord = (word: string, units: Units) => unitWords(units)[word];
export const UNIT_WORDS = Object.keys(
  unitWords({ distance: 'km', tyre: 'psi' }),
);

/** A pressure in bar in the car's own tyre unit. */
export function tyreText(bar: number, unit: unknown, mark?: string): string {
  const kpa = Math.round(bar * 100);
  if (unit === 'kPa') return String(kpa);
  return shown(fixed(unit === 'psi' ? kpa * PSI_PER_KPA : kpa / 100, 1), mark);
}
