// Shared: air conditioning, and warming or cooling the car ahead of a drive.
import { create } from 'zustand';
import {
  command,
  getClimateBookings,
  type ClimateBookings,
  type Reply,
} from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { effect, sonar } from '@components/car/effects';
import { two, clamp } from '@lib/values';
import { change, during, needCloud, tell, useVehicle } from './vehicleStore';

const say = (key: string) => tr(`vehicle.${key}`);
const COLD = '#38BDF8';
const failed = (r: Reply) => {
  if (!r.success) tell(r, undefined, say('ac_command_failed'));
};

export const TEMP = { min: 17, max: 33 };

export function setTemp(temp: number, step?: 'up' | 'down') {
  if (step === 'up') sonar(0, 0.6, 0, temp > 25 ? '#FF6B35' : COLD);
  if (step === 'down') sonar(0, 0.6, 0, temp < 20 ? COLD : '#00D4AA');
  change(
    'temp',
    { temp },
    () => command('climate', { action: 'set_temp', zone: 1, temp }),
    failed,
  );
}
export const stepTemp = (by: 1 | -1) =>
  setTemp(
    clamp(useVehicle.getState().temp + by, TEMP.min, TEMP.max),
    by > 0 ? 'up' : 'down',
  );

export function stepFan(by: 1 | -1) {
  const fan = clamp(useVehicle.getState().fan + by, 1, 7);
  if (by < 0) sonar(0, 0.5, 0, '#52525B');
  else
    for (let i = 0; i < Math.min(fan, 3); i++)
      setTimeout(() => sonar(0, 0.5, 0.3 - i * 0.3, '#00D4AA'), i * 80);
  change(
    'fan',
    { fan },
    () => command('climate', { action: 'set_fan', fan }),
    failed,
  );
}

export function switchAc(on: boolean) {
  if (on) {
    sonar(0, 0.6, 0.2, COLD);
    sonar(0, 0.6, -0.2, COLD);
    effect({ kind: 'flash', color: COLD, intensity: 0.1, count: 2 });
  } else effect({ kind: 'flash', color: '#71717A', intensity: 0.15, count: 1 });
  change(
    'power',
    // The buttons follow the car's answer.
    {},
    async () => {
      const r = await during(
        on ? 'acOn' : 'acOff',
        command(
          'climate',
          on
            ? {
                action: 'power_on',
                temp: useVehicle.getState().temp,
                remoteDurationMinutes: useBooking.getState().minutes,
              }
            : { action: 'power_off' },
        ),
      );
      return r;
    },
    r => {
      if (r.success) useVehicle.setState({ acOn: on });
      tell(r, say(on ? 'ac_on' : 'ac_off'), say('ac_command_failed'));
    },
  );
}

// ---- The booking

export const MINUTES = [10, 15, 20, 25, 30];
export const BOOKING_TEMP = { min: 15, max: 31 };

interface Booking {
  /** null: not known yet. */
  supported: boolean | null;
  id: string | null;
  /** HH:MM */
  time: string;
  temp: number;
  minutes: number;
  /** What the car says it has booked. */
  reported: { time?: string; temp?: number; minutes?: number };
  /** Saved, but the car doesn't list it. */
  unconfirmed: boolean;
  busy: 'save' | 'clear' | null;
}
export const useBooking = create<Booking>(() => ({
  supported: null,
  id: null,
  time: '07:30',
  temp: 22,
  minutes: 20,
  reported: {},
  unconfirmed: false,
  busy: null,
}));
const get = useBooking.getState;
const set = useBooking.setState;

let edited = false;
let revision = 0;
let reads = 0;

export function editBooking(
  edit: Partial<Pick<Booking, 'time' | 'temp' | 'minutes'>>,
) {
  if (get().busy) return;
  edited = true;
  set(edit);
}

const whole = (...values: unknown[]): number | null => {
  const v = values.find(x => x !== undefined && x !== null && x !== '');
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null;
};

export async function readBooking() {
  const mine = ++reads;
  const seen = revision;
  let data: ClimateBookings;
  try {
    data = await getClimateBookings();
  } catch {
    return;
  }
  if (mine !== reads || seen !== revision || edited || get().busy) return;
  if (!data.success) return;
  set({ supported: data.supported !== false });
  if (data.supported === false || data.bookingsUnavailable) return;
  const first = data.bookings?.listInfo?.[0];
  if (!first) {
    set({
      reported: {},
      ...(get().id &&
        !data.emptyBookingsMayBeStale && { id: null, unconfirmed: false }),
    });
    return;
  }
  const next: Partial<Booking> = {};
  const reported: Booking['reported'] = {};
  if (typeof first.bookingId === 'string' && first.bookingId) {
    next.id = first.bookingId;
    next.unconfirmed = false;
  }
  const when = whole(first.bookingTime, first.bookTime, first.appointmentTime);
  if (when && when > 1e9 && when < 4e9) {
    const d = new Date(when * 1000);
    next.time = reported.time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  }
  const temp = whole(first.mainSettingTemp);
  if (temp && temp <= 17) next.temp = reported.temp = temp + 14;
  const span = whole(first.timeSpan, first.timespan);
  if (span && span <= 5) next.minutes = reported.minutes = span * 5 + 5;
  set({ ...next, reported });
}

/** The next time the clock shows it, at least a minute from now. */
function nextTime(time: string): number | null {
  const [h, m] = time.split(':').map(Number);
  if (!(h >= 0 && h < 24 && m >= 0 && m < 60)) return null;
  const at = new Date();
  at.setHours(h, m, 0, 0);
  if (at.getTime() - Date.now() < 60000) at.setDate(at.getDate() + 1);
  return Math.floor(at.getTime() / 1000);
}

const FORGOTTEN = { id: null, reported: {} };

export async function saveBooking() {
  if (!needCloud() || get().busy) return;
  const { id, time, temp, minutes } = get();
  const bookingTime = nextTime(time);
  if (bookingTime === null)
    return tell({ success: false, error: say('precondition_bad_time') });
  revision++;
  set({ busy: 'save' });
  const r = await command<{ bookingId: string }>('climate-schedule', {
    action: id ? 'update' : 'create',
    bookingTime,
    temp,
    durationMinutes: minutes,
    ...(id && { bookingId: id }),
  });
  set({ busy: null });
  if (r.success) {
    const booked = r.bookingId || id;
    set({ id: booked, unconfirmed: !booked });
  } else if (id) set(FORGOTTEN);
  if (r.success || id) {
    edited = false;
    readBooking();
  }
  tell(r, say('precondition_saved'), say('precondition_save_failed'));
}

export async function clearBooking() {
  const { id, busy } = get();
  if (!needCloud() || busy || !id) return;
  revision++;
  set({ busy: 'clear' });
  const r = await command('climate-schedule', {
    action: 'delete',
    bookingId: id,
  });
  set({ busy: null, ...FORGOTTEN, unconfirmed: false });
  edited = false;
  readBooking();
  tell(r, say('precondition_cleared'), say('precondition_clear_failed'));
}
