// Shared: what the Simple page says about a trip or a period: only figures that are known to be true, and what is
// missing from a hybrid's cost.
import type { Trip, TripConfig, TripPeriod } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import {
  avgScore,
  dist,
  distUnit,
  hasScoreData,
  hasSocPair,
  inUnit,
  LITRES_PER_GAL,
  money,
  num,
  perUnit,
  signedEnergy,
  type Units,
} from '@lib/tripFormat';

/** An average below this mostly shows the battery reading's step (about 0.6 kWh). */
export const MIN_AVERAGE_KM = 5;

export interface Figure {
  value: string;
  unit?: string;
  label: string;
}

const s = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`trip.simple.${key}`, vars);

export const batteryText = (from: number, to: number) =>
  `${Math.round(from)}% → ${Math.round(to)}%`;

export const simpleDist = (km: number, u: Units) =>
  dist(km, u, inUnit(km, u) < 10 ? 1 : 0);

/** Did a hybrid's engine run? null when unknown; an older car app only knows electric cars. */
export const engineOf = (t: Trip) =>
  typeof t.engineRan === 'boolean' ? t.engineRan : t.isPhev ? null : false;

/** What it used, or null when that was not recorded; an average only where nothing but the battery drove it. */
export function energyOf(
  t: Trip,
  u: Units,
): (Figure & { back: boolean; average: boolean }) | null {
  const kwh = signedEnergy(t, u);
  const km = t.distanceKm || 0;
  const engine = engineOf(t);
  const known =
    ((t.kwhStart || 0) > 0 && (t.kwhEnd || 0) > 0) || t.energyMetered;
  if (!known || (kwh === 0 && !t.energyMetered)) return null;
  // The engine may have charged it: only an electric car surely recovered it by braking.
  if (kwh < 0)
    return {
      value: num(-kwh, 1),
      unit: 'kWh',
      label: s(engine === false ? 'recovered' : 'gained'),
      back: true,
      average: false,
    };
  const per100 = km > 0 ? (kwh / km) * 100 : 0;
  if (engine === false && km >= MIN_AVERAGE_KM && per100 > 0 && per100 <= 100)
    return {
      value: num(perUnit(per100, u), 1),
      unit: `kWh/100${distUnit(u)}`,
      label: s('consumption'),
      back: false,
      average: true,
    };
  return {
    value: num(kwh, 1),
    unit: 'kWh',
    label: s('electricity'),
    back: false,
    average: false,
  };
}

/** Petrol per 100 km when `rate`, else how much. */
function petrol(litres: number, km: number, rate: boolean, u: Units): Figure {
  const label = s('petrol');
  if (rate && km >= MIN_AVERAGE_KM && !u.mi && !u.gal)
    return { value: num((litres / km) * 100, 1), unit: 'L/100km', label };
  return u.gal
    ? { value: num(litres / LITRES_PER_GAL, 1), unit: 'gal', label }
    : { value: num(litres, 1), unit: 'L', label };
}

export function petrolOf(t: Trip, u: Units): Figure | null {
  const litres = t.litresUsed || 0;
  if (!(litres > 0.05)) return null;
  // Metered, or the gauge moved enough to tell.
  const measured =
    ((t.fuelConStart ?? -1) >= 0 &&
      (t.fuelConEnd ?? -1) >= (t.fuelConStart ?? 0)) ||
    (t.fuelPctStart ?? 0) - (t.fuelPctEnd ?? 0) >= 4;
  return petrol(litres, t.distanceKm || 0, measured, u);
}

type CostKey =
  | 'cost'
  | 'cost_no_electricity'
  | 'cost_no_petrol'
  | 'cost_partial';

/** The cost, and whether one of a hybrid's two parts is or may be missing; null when unknown. */
export function costOf(
  t: Trip,
  u: Units,
): { value: string; key: CostKey } | null {
  const engine = engineOf(t);
  const kwh = t.energyUsedKwh || 0;
  if ((t.tripCost || 0) > 0) {
    const value = money(t.tripCost!, t.currency || u.currency);
    if ((t.fuelCost || 0) > 0)
      return {
        value,
        key:
          !((t.electricCost || 0) > 0) && kwh > 0
            ? 'cost_no_electricity'
            : 'cost',
      };
    return {
      value,
      key:
        engine === true
          ? 'cost_no_petrol'
          : engine === null
          ? 'cost_partial'
          : 'cost',
    };
  }
  // Recorded before a rate was set: today's.
  if (engine === false && kwh > 0 && u.rate > 0)
    return { value: money(kwh * u.rate, u.currency), key: 'cost' };
  return null;
}

/** One trip besides its distance and duration: what is known. */
export function tripFigures(t: Trip, u: Units): Figure[] {
  const cost = costOf(t, u);
  const list = [
    energyOf(t, u),
    petrolOf(t, u),
    cost && { value: cost.value, label: s(cost.key) },
    hasSocPair(t) && {
      value: batteryText(t.socStart!, t.socEnd!),
      label: s('battery'),
    },
    hasScoreData(t) && {
      value: String(avgScore(t)),
      unit: '/100',
      label: s('score'),
    },
  ];
  return list.filter(x => !!x);
}

function periodCost(p: TripPeriod, u: Units): Figure | null {
  const cost = Number(p.totalCost) || 0;
  const kwh = Number(p.totalEnergyKwh) || 0;
  // Amounts in two currencies have no sum.
  if (p.mixedCurrencies) return { value: '--', label: s('cost_mixed') };
  if (!(cost > 0))
    return u.rate > 0 && kwh > 0 && !p.anyPhev
      ? { value: money(kwh * u.rate, u.currency), label: s('cost') }
      : null;
  const fuel = Number(p.totalFuelCost) || 0;
  const partly = (p.partlyPricedTrips || 0) > 0;
  const some = p.pricedTrips != null && p.pricedTrips < (p.tripCount || 0);
  const missing =
    !fuel && (partly || (p.totalLitres || 0) > 0.05)
      ? 'cost_no_petrol'
      : kwh > 0 && cost - fuel < 0.005
      ? 'cost_no_electricity'
      : partly
      ? 'cost_partial'
      : '';
  return {
    value: money(cost, p.costCurrency || u.currency),
    label: missing
      ? s(some ? 'cost_partial' : missing)
      : some
      ? s('cost_some', { priced: p.pricedTrips, total: p.tripCount })
      : s('cost'),
  };
}

export function periodFigures(p: TripPeriod | null, u: Units): Figure[] {
  if (!p || !((p.tripCount || 0) > 0)) return [];
  const kwh = Number(p.totalEnergyKwh) || 0;
  const litres = Number(p.totalLitres) || 0;
  const list = [
    {
      value: simpleDist(Number(p.totalDistanceKm) || 0, u),
      label: s('count', { count: p.tripCount }),
    },
    // An older car app can't say which trips' energy is known.
    (p.consumptionKm || 0) >= MIN_AVERAGE_KM &&
      (p.consumptionKwh || 0) > 0 && {
        value: num(perUnit((p.consumptionKwh! / p.consumptionKm!) * 100, u), 1),
        unit: `kWh/100${distUnit(u)}`,
        label: s(p.anyPhev ? 'average_electric' : 'average'),
      },
    kwh > 0 && { value: num(kwh, 1), unit: 'kWh', label: s('electricity') },
    litres > 0.05 && petrol(litres, p.fuelKm || 0, true, u),
    periodCost(p, u),
  ];
  return list.filter(x => !!x);
}

/** No rate, so no cost: the page offers to add one. */
export const needsRate = (
  p: TripPeriod | null,
  config: TripConfig | undefined,
) =>
  !!config &&
  !!p?.tripCount &&
  !p.mixedCurrencies &&
  !((p.totalCost || 0) > 0) &&
  !((config.electricityRate || 0) > 0);
