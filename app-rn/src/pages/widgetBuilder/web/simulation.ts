// Browser: a made-up car for trying a widget: a few situations, and a second of driving or charging in them.
import { clamp, finite } from '@lib/values';
import type { Signal } from './customWidgets';
import type { Readings } from './engine/types';

type Numbers = Record<string, number>;

const n = (v: unknown) => (finite(v) ? v : 0);
const to = (v: number, decimals: number) => Number(v.toFixed(decimals));

const STILL = {
  driving: false,
  reversing: false,
  speed: 0,
  power: 0,
  accel_pct: 0,
  brake_pct: 0,
  motor_front_rpm: 0,
  motor_rear_rpm: 0,
  hazard_ahead: false,
};
const NOT_CHARGING = {
  is_charging: false,
  is_dcfc: false,
  charge_power: null,
  charging_eta_minutes: null,
  charge_added_kwh: null,
  charge_cost: null,
};
const MOVING = {
  ...NOT_CHARGING,
  driving: true,
  reversing: false,
  hazard_ahead: false,
};

interface Setup {
  set: Readings;
  drive?: 'town' | 'highway';
  charge?: 'ac' | 'dc';
  hazards?: boolean;
}
const SETUPS = {
  parked: { set: { ...STILL, ...NOT_CHARGING } },
  town: { drive: 'town', set: MOVING },
  highway: { drive: 'highway', set: MOVING },
  ac: {
    charge: 'ac',
    set: {
      ...STILL,
      is_charging: true,
      is_dcfc: false,
      charge_power: 7.2,
      soc: 46,
      ev_range_km: 202,
      calibrated_range_km: 194,
      charging_eta_minutes: 142,
      charge_added_kwh: 12.4,
      charge_cost: 3.1,
    },
  },
  dc: {
    charge: 'dc',
    set: {
      ...STILL,
      is_charging: true,
      is_dcfc: true,
      charge_power: 88,
      soc: 34,
      ev_range_km: 150,
      calibrated_range_km: 143,
      charging_eta_minutes: 26,
      charge_added_kwh: 21.8,
      charge_cost: 10.9,
    },
  },
  low: {
    set: {
      ...STILL,
      ...NOT_CHARGING,
      soc: 14,
      ev_range_km: 58,
      calibrated_range_km: 55,
    },
  },
  hazard: {
    drive: 'town',
    hazards: true,
    set: {
      ...MOVING,
      hazard_ahead: true,
      hazard_type: 0,
      hazard_m: 320,
      hazard_sev: 2,
      hazard_count: 1,
    },
  },
} satisfies Record<string, Setup>;

export type Situation = keyof typeof SETUPS;
export const SITUATIONS = Object.keys(SETUPS) as Situation[];
export const setupOf = (id: string): Setup | undefined =>
  (SETUPS as Record<string, Setup>)[id];

/** What each reading starts as. */
export function startingData(signals: Signal[]): Readings {
  return {
    currency: '$',
    ...Object.fromEntries(
      signals.map(s => [
        s.key,
        s.def !== undefined ? s.def : s.type === 'bool' ? false : s.min ?? 0,
      ]),
    ),
  };
}

let second = 0;
let lastSpeed = 0;
let hazard = 0;
/** [kind, severity, signs in a row] */
const HAZARDS = [
  [0, 2, 1],
  [1, 3, 1],
  [3, 1, 1],
  [0, 2, 3],
];

function drive(kind: 'town' | 'highway', d: Readings): Numbers {
  const t = ++second;
  const stop =
    t % 90 < 14 ? Math.pow(Math.sin((Math.PI * (t % 90)) / 14), 2) : 0;
  const wave =
    kind === 'highway'
      ? 108 + 9 * Math.sin(t / 31) + 4 * Math.sin(t / 7)
      : 46 + 26 * Math.sin(t / 23) + 12 * Math.sin(t / 7) - 44 * stop;
  const speed = clamp(wave, 0, 135);
  const gain = t === 1 ? 0 : speed - lastSpeed;
  lastSpeed = speed;
  const kw = clamp(
    gain < -0.8
      ? gain * 6.2
      : 0.0011 * speed * speed + 0.12 * speed + gain * (gain > 0 ? 9.5 : 7),
    -70,
    165,
  );
  const tripKm = to(n(d.trip_km) + speed / 3600, 2);
  const tripKwh = to(n(d.trip_kwh) + kw / 3600, 3);
  const soc = Math.max(0, to(n(d.soc) - (kw / 3600 / 60) * 100, 2));
  const grade = to(3 * Math.sin(t / 37), 1);
  return {
    speed: Math.round(speed),
    power: Math.round(kw),
    accel_pct: gain > 0 ? Math.min(100, Math.round(18 + gain * 9)) : 0,
    brake_pct: gain < -0.8 ? Math.min(100, Math.round(-gain * 8)) : 0,
    motor_front_rpm: Math.round(speed * 92),
    motor_rear_rpm: Math.round(speed * 92),
    trip_km: tripKm,
    trip_kwh: tripKwh,
    trip_minutes: to(n(d.trip_minutes) + 1 / 60, 2),
    trip_top_kmh: Math.max(n(d.trip_top_kmh), Math.round(speed)),
    ...(tripKm > 0.1 && {
      trip_wh_per_km: Math.round((tripKwh * 1000) / tripKm),
    }),
    soc,
    ev_range_km: Math.round(soc * 4.4),
    calibrated_range_km: Math.round(soc * 4.2),
    grade_pct: grade,
    altitude_m: Math.round(n(d.altitude_m) + ((speed / 3.6) * grade) / 100),
  };
}

/** Eight times as fast as the real thing. */
function charge(kind: 'ac' | 'dc', d: Readings): Readings {
  if (!d.is_charging) return {};
  const limit = n(d.charge_limit) || 100;
  const kw =
    kind === 'dc' ? Math.max(18, 92 - Math.max(0, n(d.soc) - 50) * 2.4) : 7.2;
  const soc = Math.min(limit, to(n(d.soc) + (kw / 3600 / 60) * 100 * 8, 2));
  const added = to(n(d.charge_added_kwh) + (kw / 3600) * 8, 2);
  return {
    charge_power: to(kw, 1),
    soc,
    ev_range_km: Math.round(soc * 4.4),
    calibrated_range_km: Math.round(soc * 4.2),
    charging_eta_minutes: Math.max(
      0,
      Math.round(((((limit - soc) / 100) * 60) / kw) * 60),
    ),
    charge_added_kwh: added,
    charge_cost: to(added * (kind === 'dc' ? 0.5 : 0.25), 2),
    ...(soc >= limit && NOT_CHARGING),
  };
}

/** Hazards close in at the car's speed; past one, the next comes into view. */
function approach(d: Readings): Readings {
  const away = Math.round(n(d.hazard_m) - Math.max(9, n(d.speed) / 3.6) * 2.5);
  if (away >= 15) return { hazard_ahead: true, hazard_m: away };
  hazard = (hazard + 1) % HAZARDS.length;
  const [hazard_type, hazard_sev, hazard_count] = HAZARDS[hazard];
  return {
    hazard_ahead: true,
    hazard_m: 340,
    hazard_type,
    hazard_sev,
    hazard_count,
  };
}

/** The readings a second later; the same object when nothing goes on by itself. */
export function secondLater(situation: string, d: Readings): Readings {
  const s = setupOf(situation);
  if (!s?.drive && !s?.charge) return d;
  let next = d;
  if (s.drive) next = { ...next, ...drive(s.drive, next) };
  if (s.charge) next = { ...next, ...charge(s.charge, next) };
  if (s.hazards) next = { ...next, ...approach(next) };
  return next;
}
