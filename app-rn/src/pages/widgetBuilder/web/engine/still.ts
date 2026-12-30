// Browser: a widget at a believable moment, for still previews: driving along, a pothole coming up.
import type { Look, Readings, Shown, Units, WidgetDoc } from './types';
import { now, Widget } from './widget';

const SAMPLE: Readings = {
  soc: 72,
  ev_range_km: 318,
  calibrated_range_km: 305,
  fuel_pct: null,
  is_phev: false,
  is_charging: false,
  charge_power: null,
  charge_limit: 80,
  charging_eta_minutes: null,
  is_dcfc: false,
  driving: true,
  reversing: false,
  speed: 64,
  power: 22,
  accel_pct: 18,
  brake_pct: 0,
  motor_front_rpm: 5400,
  motor_rear_rpm: 5400,
  trip_km: 23.4,
  trip_minutes: 31,
  trip_wh_per_km: 152,
  trip_kwh: 3.6,
  trip_top_kmh: 96,
  tyre_fl: 2.48,
  tyre_fr: 2.5,
  tyre_rl: 2.46,
  tyre_rr: 2.5,
  tyre_low_bar: 2.34,
  tyre_high_bar: 3.1,
  locked: false,
  altitude_m: 214,
  grade_pct: 1.5,
  hazard_ahead: true,
  hazard_type: 1,
  hazard_m: 180,
  hazard_sev: 2,
  hazard_count: 1,
};
/** Two minutes of driving before it. */
const HISTORY = Array.from({ length: 120 }, (_, t) => {
  const speed = Math.max(0, 50 + 28 * Math.sin(t / 13) + 10 * Math.sin(t / 5));
  const power = 0.0011 * speed * speed + 0.12 * speed + 12 * Math.cos(t / 13);
  return { ago: (120 - t) * 1000, data: { ...SAMPLE, speed, power } };
});

export function stillWidget(
  doc: WidgetDoc,
  { look, units, ...words }: Shown & { look: Look; units: Units },
): Widget {
  const w = new Widget(doc, look);
  Object.assign(w.env, words, { units, driving: true, reduceMotion: true });
  const end = now();
  w.seed(HISTORY.map(({ ago, data }) => ({ t: end - ago, data })));
  w.bind(SAMPLE, false);
  return w;
}
