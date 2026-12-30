// Shared: the trip list's numbers, ported from web/shared/trips.js and core.js.
import type { Trip, TripConfig, TripPeriod } from '@api/endpoints/trip';
import { money, num } from '@i18n/number';
import { tr } from '@i18n/useT';
import { KM_TO_MI } from './units';

export { money, num };

export const LITRES_PER_GAL = 3.785411784;

export interface Units {
  mi: boolean;
  rate: number;
  currency: string;
  nominalKwh: number;
  gal: boolean;
}

export function unitsFrom(config?: TripConfig): Units {
  return {
    mi: config?.distanceUnit === 'mi',
    rate: config?.electricityRate || 0,
    currency: config?.currency || '$',
    nominalKwh: config?.nominalKwh || 0,
    gal: config?.fuelUnit === 'gal',
  };
}

/** core.js dist(): whole units unless decimals are asked for. */
export function dist(km: number, u: Units, d?: number): string {
  const v = u.mi ? km * KM_TO_MI : km;
  return `${d != null ? num(v, d) : Math.round(v)} ${u.mi ? 'mi' : 'km'}`;
}

export const distUnit = (u: Units) => (u.mi ? 'mi' : 'km');
export const speedUnit = (u: Units) => (u.mi ? 'mph' : 'km/h');
/** A distance or speed in the chosen unit. */
export const inUnit = (km: number, u: Units) => (u.mi ? km * KM_TO_MI : km);
/** Something per km, per the chosen unit. */
export const perUnit = (perKm: number, u: Units) =>
  u.mi ? perKm / KM_TO_MI : perKm;

/** A rate keeps its own decimals: two at least, four at most (0.165 stays 0.165). */
export function rateText(rate: number, sym: string): string {
  const own = (String(Number(rate.toFixed(4))).split('.')[1] || '').length;
  return money(rate, sym, Math.max(2, own));
}

export function duration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '--';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}

const scores = (t: Trip) => [
  t.anticipationScore || 0,
  t.smoothnessScore || 0,
  t.speedDisciplineScore || 0,
  t.efficiencyScore || 0,
  t.consistencyScore || 0,
];

export const avgScore = (t: Trip) =>
  Math.floor(scores(t).reduce((a, b) => a + b, 0) / 5);
export const hasScoreData = (t: Trip) => scores(t).some(Boolean);
export const hasSocPair = (t: Trip) =>
  (t.socStart || 0) > 0 && (t.socEnd || 0) > 0;

/** Rebuilt from GPS telemetry: real distance and time, but no battery, energy or score. */
export function isRecovered(t: Trip): boolean {
  if ((t.telemetryFilePath || '').startsWith('imported://')) return false;
  if (hasScoreData(t)) return false;
  if (t.socStart || t.socEnd) return false;
  return !(t.energyUsedKwh || t.efficiencySocPerKm);
}

export function isPartial(t: Trip): boolean {
  if ((t.telemetryFilePath || '').startsWith('imported://')) return false;
  if (isRecovered(t)) return false;
  return (t.socStart || 0) > 0 && (t.socEnd || 0) <= 0;
}

export function nominalKwh(t: Trip, u: Units): number {
  const ss = t.socStart || 0;
  const ks = t.kwhStart || 0;
  if (ks > 0 && ss > 5) return ks / (ss / 100);
  return u.nominalKwh > 0 ? u.nominalKwh : 82.56;
}

export const tripEnergy = (t: Trip) => t.energyUsedKwh || 0;

/** Net kWh, negative when the pack ended fuller (regen); SoC alone needs more than 1% of gain. */
export function signedEnergy(t: Trip, u: Units): number {
  if (t.signedEnergyKwh) return t.signedEnergyKwh;
  const ks = t.kwhStart || 0;
  const ke = t.kwhEnd || 0;
  if (ks > 0 && ke > 0 && ks !== ke) return ks - ke;
  const ss = t.socStart || 0;
  const se = t.socEnd || 0;
  if (ss > 0 && se - ss > 1) return ((ss - se) / 100) * nominalKwh(t, u);
  return 0;
}

/** Stored cost, else energy × rate, else an estimate from the SoC drop. */
export function tripCost(t: Trip, u: Units): string {
  const cur = t.currency || u.currency;
  if ((t.tripCost || 0) > 0) return money(t.tripCost!, cur);
  const energy = t.energyUsedKwh || 0;
  if (energy > 0 && u.rate > 0) return money(energy * u.rate, cur);
  if (u.rate > 0) {
    const ss = t.socStart || 0;
    const se = t.socEnd || 0;
    if (se > 0 && ss > se) {
      return '~' + money(((ss - se) / 100) * nominalKwh(t, u) * u.rate, cur);
    }
  }
  return '';
}

interface CostSplit {
  electric?: string;
  petrol?: string;
  litres?: string;
}

/** PHEV cost legs under the total. */
export function costSplit(t: Trip, u: Units): CostSplit | null {
  const cur = t.currency || u.currency;
  const fuel = t.fuelCost || 0;
  const elec = t.electricCost || 0;
  if (fuel > 0 && elec > 0) {
    return { electric: money(elec, cur), petrol: money(fuel, cur) };
  }
  if (fuel > 0) {
    const l = t.litresUsed || 0;
    return {
      petrol: money(fuel, cur),
      litres:
        l > 0
          ? u.gal
            ? `${num(l / LITRES_PER_GAL, 2)} gal`
            : `${num(l, 2)} L`
          : undefined,
    };
  }
  return null;
}

export const volumeText = (litres: number, u: Units) =>
  u.gal ? `${num(litres / LITRES_PER_GAL, 1)} gal` : `${num(litres, 1)} L`;

/** The kWh and km a period's average is taken over: only the trips whose energy is known, when the car says which. */
export const averageBasis = (p: TripPeriod | null) =>
  p?.consumptionKm != null
    ? {
        km: Number(p.consumptionKm) || 0,
        kwh: Number(p.consumptionKwh) || 0,
      }
    : null;

export interface SummaryTile {
  key: string;
  value: string;
  label: string;
}

/** The Period Summary tiles, from the daemon's totals for the whole window. */
export function summaryTiles(p: TripPeriod | null, u: Units): SummaryTile[] {
  const unit = u.mi ? 'mi' : 'km';
  const dash = '--';
  const distKm = Number(p?.totalDistanceKm) || 0;
  const energy = Number(p?.totalEnergyKwh) || 0;
  const soc = Number(p?.totalSocDelta) || 0;
  const cost = Number(p?.totalCost) || 0;
  const litres = Number(p?.totalLitres) || 0;
  const known = averageBasis(p);
  const { km, kwh } = known ?? { km: distKm, kwh: energy };
  let consumption = dash;
  if (km > 0.5 && kwh > 0) consumption = num(perUnit((kwh / km) * 100, u), 1);
  else if (!known && distKm > 0.5 && soc > 0)
    consumption = num(perUnit((soc / distKm) * 100, u), 1) + '%';
  let costText = dash;
  if (cost > 0) costText = money(cost, u.currency, 1);
  else if (energy > 0 && u.rate > 0)
    costText = money(energy * u.rate, u.currency, 1);
  const tiles: SummaryTile[] = [
    {
      key: 'trips',
      value: p ? String(Number(p.tripCount) || 0) : dash,
      label: tr('trip.summary.trips'),
    },
    {
      key: 'distance',
      value: p ? num(Math.round(u.mi ? distKm * KM_TO_MI : distKm), 1) : dash,
      label: unit,
    },
    {
      key: 'hours',
      value: p ? num((Number(p.totalDurationSeconds) || 0) / 3600, 1) : dash,
      label: tr('trip.summary.hours'),
    },
    {
      key: 'score',
      value: p?.avgScore != null ? String(p.avgScore) : dash,
      label: tr('trip.summary.avg_score'),
    },
    { key: 'kwh', value: energy > 0 ? num(energy, 1) : dash, label: 'kWh' },
    { key: 'consumption', value: consumption, label: `kWh/100${unit}` },
    {
      key: 'efficiency',
      value: km > 0.5 && kwh > 0 ? num(inUnit(km / kwh, u), 1) : dash,
      label: `${unit}/kWh`,
    },
  ];
  if (p?.anyPhev && litres > 0) {
    tiles.push({
      key: 'fuel',
      value: volumeText(litres, u),
      label: tr('trip.summary.litres'),
    });
  }
  tiles.push({ key: 'cost', value: costText, label: tr('trip.summary.cost') });
  return tiles;
}
