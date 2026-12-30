// Shared: the live values as the car publishes them, by field, each with its unit.
import { clockTime } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import {
  distText,
  pressureText,
  speedText,
  type CarUnits,
} from '@hooks/useCarUnits';

/** The order the page lists them in; any other field follows by name. */
const ORDER =
  'utc soc power speed lat lon is_charging is_dcfc is_parked elevation heading gear ext_temp batt_temp cabin_temp inside_temp odometer soh soh_oem capacity capacity_ah ev_range_km trip_km trip_hours trip_kwh consumption_50km driving_time_hours charging_eta_hours charging_eta_minutes key_battery vin hv_pack_v cell_v_max cell_v_min cell_v_delta soc_hev cell_t_max cell_t_min cell_t_avg cell_t_delta coolant_temp bodywork_batt_temp volt_12v volt_12v_level batt_12v_level motor_front_rpm motor_rear_rpm motor_front_torque engine_rpm accel_pct brake_pct steering_deg slope_deg energy_mode op_mode total_elec_con total_fuel_con fuel_range_km fuel_pct bodywork_range_km ev_mileage_km charging_state charger_state charging_mode charging_gun charging_type charging_pct charging_capacity_kwh charging_v2l wireless_charging_left wireless_charging_right wireless_charging_status tyre_p_fl tyre_p_fr tyre_p_rl tyre_p_rr tyre_p_state_fl tyre_p_state_fr tyre_p_state_rl tyre_p_state_rr tyre_leak_fl tyre_leak_fr tyre_leak_rl tyre_leak_rr tyre_signal_fl tyre_signal_fr tyre_signal_rl tyre_signal_rr tyre_t_fl tyre_t_fr tyre_t_rl tyre_t_rr tyre_system_state tyre_temp_state door_open locked door_lock window_open light_left_turn light_right_turn light_low_beam light_high_beam light_rear_fog light_front_fog light_hazard light_drl ac_on ac_cycle ac_wind ac_fan temp_unit seatbelt seat_heat seat_cool wiper_state sunroof_state sunroof_pos sunshade_pct drift_mode engine_coolant_level oil_level engine_code passenger_detection emergency_alarm power_level mcu_status radar_distances speed_limit_warning pm25_inside pm25_outside key_start_state key_missing key_bt_low_power key_power_low key_detection_reminder smart_key_warn vd_timestamp'.split(
    ' ',
  );

type Show = (n: number, u: CarUnits) => string;
const num =
  (unit: string, d = 1): Show =>
  n =>
    n.toFixed(d) + unit;
const SHOW: [string, Show][] = [
  ['utc vd_timestamp', n => clockTime(n * 1000)],
  [
    'is_charging is_dcfc is_parked charging_v2l drift_mode speed_limit_warning light_low_beam light_high_beam light_rear_fog light_front_fog light_hazard light_drl door_open locked',
    n => tr(n ? 'common.yes' : 'common.no'),
  ],
  [
    'soc soc_hev soh soh_oem fuel_pct charging_pct accel_pct brake_pct sunshade_pct',
    num('%'),
  ],
  ['power', num(' kW')],
  ['trip_kwh charging_capacity_kwh capacity', num(' kWh')],
  ['consumption_50km', num(' kWh/100km')],
  ['volt_12v cell_v_max cell_v_min cell_v_delta', num(' V', 3)],
  ['hv_pack_v', num(' V')],
  [
    'ext_temp batt_temp cabin_temp inside_temp cell_t_max cell_t_min cell_t_avg cell_t_delta coolant_temp bodywork_batt_temp tyre_t_fl tyre_t_fr tyre_t_rl tyre_t_rr',
    num(' °C'),
  ],
  ['odometer trip_km', (n, u) => distText(n, u, 1)],
  ['ev_range_km fuel_range_km bodywork_range_km ev_mileage_km', num(' km', 0)],
  ['speed', (v, u) => speedText(v, u, 1)],
  ['tyre_p_fl tyre_p_fr tyre_p_rl tyre_p_rr', pressureText],
  ['lat lon', num('', 6)],
  ['capacity_ah', num(' Ah')],
  ['elevation', num(' m')],
  ['heading', num('°', 0)],
  ['steering_deg slope_deg', num('°')],
  [
    'trip_hours driving_time_hours charging_eta_hours',
    n => `${n.toFixed(2)} ${tr('vehicle.hour_compact')}`,
  ],
  ['charging_eta_minutes', n => `${n} ${tr('vehicle.minute')}`],
  [
    'motor_front_rpm motor_rear_rpm engine_rpm',
    n => `${n} ${tr('widgetBuilder.unit_rpm')}`,
  ],
  ['motor_front_torque', num(' Nm')],
  ['pm25_inside pm25_outside', n => `${n} µg/m³`],
];
const BY_FIELD = new Map(
  SHOW.flatMap(([fields, show]) => fields.split(' ').map(f => [f, show])),
);

function text(field: string, value: unknown, units: CarUnits): string {
  if (value == null) return '--';
  const show = BY_FIELD.get(field);
  const n = Number(value);
  if (show && !isNaN(n)) return show(n, units);
  if (typeof value === 'object') return JSON.stringify(value);
  return typeof value === 'number' && !Number.isInteger(value)
    ? value.toFixed(2)
    : String(value);
}

export function telemetryRows(
  data: Record<string, unknown>,
  units: CarUnits,
): [string, string][] {
  const known = ORDER.filter(f => f in data);
  const others = Object.keys(data)
    .filter(f => !ORDER.includes(f))
    .sort();
  return [...known, ...others].map(f => [f, text(f, data[f], units)]);
}
