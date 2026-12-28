// Shared: the tyre limits as typed. The car keeps whole kPa; the fields show the chosen unit.
import type { PressureUnit, TyreLimits } from '@api/endpoints/tyreLimits';
import { tr } from '@i18n/useT';
import { KPA_TO_PSI } from '@lib/units';

const MIN = 80;
const MAX = 600;

export const DEFAULTS: TyreLimits = {
  frontLow: 234,
  frontHigh: 310,
  rearLow: 234,
  rearHigh: 310,
  criticalLow: 152,
};
export type TyreField = keyof TyreLimits;
const FIELDS = Object.keys(DEFAULTS) as TyreField[];
type TyreTexts = Record<TyreField, string>;

export const UNIT_LABEL: Record<PressureUnit, string> = {
  kpa: 'kPa',
  psi: 'PSI',
  bar: 'bar',
};

/** Enough decimals for every whole kPa to survive the way there and back. */
function format(kpa: number, unit: PressureUnit): string {
  if (unit === 'kpa') return String(Math.round(kpa));
  return unit === 'bar'
    ? (kpa / 100).toFixed(2)
    : (kpa * KPA_TO_PSI).toFixed(1);
}

function parse(text: string, unit: PressureUnit): number | null {
  const raw = text.trim();
  if (unit === 'kpa') return /^\d+$/.test(raw) ? parseInt(raw, 10) : null;
  if (!/^\d+(?:[.,]\d+)?$/.test(raw)) return null;
  const n = parseFloat(raw.replace(',', '.'));
  return Math.round(unit === 'bar' ? n * 100 : n / KPA_TO_PSI);
}

const each = <V>(value: (f: TyreField) => V) =>
  Object.fromEntries(FIELDS.map(f => [f, value(f)])) as Record<TyreField, V>;

export const toTexts = (limits: TyreLimits, unit: PressureUnit): TyreTexts =>
  each(f => format(limits[f], unit));

/** Empty or half-typed fields stay as they are. */
export const convert = (
  texts: TyreTexts,
  from: PressureUnit,
  to: PressureUnit,
): TyreTexts =>
  each(f => {
    const kpa = parse(texts[f], from);
    return kpa === null ? texts[f] : format(kpa, to);
  });

type TyreCheck = { limits: TyreLimits } | { error: string; bad: TyreField[] };

export function check(texts: TyreTexts, unit: PressureUnit): TyreCheck {
  const v = each(f => parse(texts[f], unit));
  const out = FIELDS.filter(f => {
    const n = v[f];
    return n === null || n < MIN || n > MAX;
  });
  if (out.length)
    return {
      bad: out,
      error: tr('notif.tyre_err_range_unit', {
        min: format(MIN, unit),
        max: format(MAX, unit),
        unit: UNIT_LABEL[unit],
      }),
    };
  const limits = v as TyreLimits;
  for (const [low, high] of [
    ['frontLow', 'frontHigh'],
    ['rearLow', 'rearHigh'],
  ] as const)
    if (limits[high] <= limits[low])
      return { bad: [low, high], error: tr('notif.tyre_err_order') };
  if (limits.criticalLow > Math.min(limits.frontLow, limits.rearLow))
    return { bad: ['criticalLow'], error: tr('notif.tyre_err_critical') };
  return { limits };
}
