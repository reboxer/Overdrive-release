// Shared: what Simple says about an opened trip: its main figures, the rest under "More details", and how it compares
// with the same trip on other days.
import type { Trip } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import {
  avgScore,
  distUnit,
  duration,
  hasScoreData,
  hasSocPair,
  inUnit,
  money,
  num,
  speedUnit,
  type Units,
} from '@lib/tripFormat';
import {
  batteryText,
  costOf,
  energyOf,
  engineOf,
  MIN_AVERAGE_KM,
  petrolOf,
  simpleDist,
  type Figure,
} from './figures';

const s = (key: string) => tr(`trip.simple.${key}`);

const speed = (kmh: number | undefined, u: Units, key: string) =>
  (kmh || 0) > 0 && {
    value: num(inUnit(kmh!, u), 0),
    unit: speedUnit(u),
    label: s(key),
  };

export function mainFigures(t: Trip, u: Units): Figure[] {
  const energy = energyOf(t, u);
  const cost = costOf(t, u);
  const list = [
    {
      value: simpleDist(t.distanceKm || 0, u),
      label: tr('trip.live.distance'),
    },
    {
      value: duration(t.durationSeconds),
      label: tr('trip.detail.duration'),
    },
    energy,
    petrolOf(t, u),
    cost && { value: cost.value, label: s(cost.key) },
    hasSocPair(t) && {
      value: batteryText(t.socStart!, t.socEnd!),
      label: s('battery'),
    },
    energy?.average && {
      value: num(t.energyUsedKwh || 0, 1),
      unit: 'kWh',
      label: s('electricity'),
    },
    speed(t.avgSpeedKmh, u, 'avg_speed'),
    hasScoreData(t) && {
      value: String(avgScore(t)),
      unit: '/100',
      label: s('score'),
    },
  ];
  return list.filter(x => !!x);
}

function odometer(t: Trip, u: Units): Figure | null {
  const from = t.odometerStartKm || 0;
  const to = t.odometerEndKm || 0;
  if (!(from > 0 && to > 0)) return null;
  // On a short trip both would round to the same number.
  const digits = inUnit(to - from, u) < 10 ? 1 : 0;
  const text = (km: number) => num(inUnit(km, u), digits);
  return {
    value: `${text(from)} → ${text(to)}`,
    unit: distUnit(u),
    label: s('odometer'),
  };
}

export function moreFigures(t: Trip, u: Units): Figure[] {
  const metres = (m: number | undefined, key: string) =>
    (m || 0) > 0 && { value: num(m!, 0), unit: 'm', label: s(key) };
  const tank = [t.fuelPctStart ?? -1, t.fuelPctEnd ?? -1];
  const list = [
    speed(t.maxSpeedKmh, u, 'max_speed'),
    // 0 is also "not read".
    !!t.extTempC && {
      value: num(t.extTempC, 0),
      unit: '°C',
      label: s('outside'),
    },
    metres(t.elevationGainM, 'climb'),
    metres(t.elevationLossM, 'descent'),
    odometer(t, u),
    !!energyOf(t, u)?.average &&
      (t.energyUsedKwh || 0) > 0 && {
        value: num(inUnit((t.distanceKm || 0) / t.energyUsedKwh!, u), 1),
        unit: `${distUnit(u)}/kWh`,
        label: s('per_kwh'),
      },
    tank[0] >= 0 &&
      tank[1] >= 0 && {
        value: batteryText(tank[0], tank[1]),
        label: s('tank'),
      },
    (t.electricityRate || 0) > 0 && {
      value: money(t.electricityRate!, t.currency || u.currency, 2),
      unit: '/kWh',
      label: s('rate'),
    },
  ];
  return list.filter(x => !!x);
}

export interface Usual {
  kwh: number;
  /** This trip against it, in percent. */
  pct: number;
  text: string;
}

/**
 * The new interface's one rule for "usual": at least two other trips on the route, about as long, none with the engine.
 * null without them.
 */
export function againstUsual(t: Trip, similar: Trip[]): Usual | null {
  const known = (x: Trip) =>
    engineOf(x) === false &&
    (x.energyUsedKwh || 0) > 0 &&
    (x.distanceKm || 0) >= MIN_AVERAGE_KM;
  if (!known(t)) return null;
  // Same start and end is not the same trip: a round trip from home can be any length.
  const others = similar.filter(
    x => known(x) && Math.abs(x.distanceKm! / t.distanceKm! - 1) <= 0.2,
  );
  if (others.length < 2) return null;
  const kwh =
    others.reduce((sum, x) => sum + x.energyUsedKwh!, 0) / others.length;
  const pct = Math.round((t.energyUsedKwh! / kwh - 1) * 100);
  const key =
    pct === 0 ? 'same_energy' : pct < 0 ? 'less_energy' : 'more_energy';
  return {
    kwh,
    pct,
    text: tr(`trip.route_compare.${key}`, { pct: Math.abs(pct) }),
  };
}
