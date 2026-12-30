// Shared: vehicle control's plain commands: locks, trunk, windows, seats, lights, driver aids, sounds.
import {
  AREAS,
  command,
  getEngineSound,
  post,
  type Area,
  type EngineSound,
} from '@api/endpoints/vehicleControl';
import { create } from 'zustand';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { effect, sonar } from '@components/car/effects';
import {
  change,
  during,
  hold,
  needCloudOrKey,
  offerCloud,
  readState,
  tell,
  useVehicle,
} from './vehicleStore';

const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`vehicle.${key}`, args);
const get = useVehicle.getState;
const set = useVehicle.setState;

// ---- Security

type Keyed = [
  path: string,
  fx: 'lock' | 'unlock' | 'lights',
  done: string,
  failed?: string,
];
const KEYED: Record<'lock' | 'unlock' | 'flash' | 'find', Keyed> = {
  lock: ['lock', 'lock', 'car_locked', 'lock_failed'],
  unlock: ['unlock', 'unlock', 'car_unlocked', 'unlock_failed'],
  flash: ['flash', 'lights', 'lights_flashed', 'flash_failed'],
  find: ['find-car', 'lights', ''],
};

export async function sendKey(what: keyof typeof KEYED) {
  if (!needCloudOrKey()) return;
  const [path, fx, done, failed] = KEYED[what];
  effect({ kind: fx });
  const r = await during(what, command(path));
  tell(
    r,
    done ? say(done) : tr('vehicle_control.find_car_label'),
    failed && say(failed),
  );
  offerCloud(r);
}

export async function switchPower(on: boolean) {
  const key = on ? 'power_on' : 'power_off';
  const sure = await confirmDialog({
    title: say(`${key}_confirm`),
    body: say(`${key}_confirm_body`),
    confirmLabel: say(key),
    cancelLabel: tr('common.cancel'),
    danger: !on,
  });
  if (!sure) return;
  tell(
    await during(key, command(on ? 'power-on' : 'power-off')),
    say(`${key}_sent`),
    say(`${key}_failed`),
  );
}

export async function rebootScreen() {
  const sure = await confirmDialog({
    title: say('ivi_reboot_confirm_title'),
    body: say('ivi_reboot_confirm_body'),
    confirmLabel: say('ivi_reboot'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return;
  tell(
    await during(
      'reboot',
      post('/api/system/ivi-reboot', { confirm: 'REBOOT' }),
    ),
    say('ivi_reboot_requested'),
    say('ivi_reboot_failed'),
  );
}

// ---- Trunk and windows

export async function moveTrunk(open: boolean) {
  if (!open) {
    showToast(say('closing_trunk'), 'info');
    effect({ kind: 'lock' });
  }
  const r = await during(
    open ? 'trunkOpen' : 'trunkClose',
    command('trunk', { action: open ? 'open' : 'close' }),
  );
  if (r.success) effect({ kind: 'trunk', open });
  tell(
    r,
    say(open ? 'trunk_opening' : 'trunk_closing'),
    say(open ? 'trunk_failed' : 'trunk_close_failed'),
  );
}

const windowMoves: Partial<Record<Area, number>> = {};

export async function moveWindow(area: Area, target: number) {
  const from = get().windows[area];
  const mine = (windowMoves[area] = (windowMoves[area] ?? 0) + 1);
  const r = await command('window', {
    area: AREAS.indexOf(area) + 1,
    targetPercent: target,
  });
  if (mine !== windowMoves[area]) return;
  if (r.success) {
    if (from >= 0 && Math.abs(from - target) > 5)
      effect({ kind: 'window', area, open: target > from });
    set(s => ({ windowTarget: { ...s.windowTarget, [area]: target } }));
  } else readState();
  tell(r);
}

const ALL = {
  open: [{ area: 0, command: 1 }, 'windows_all_opening', 'windows_all_opening'],
  close: [
    { area: 0, command: 2 },
    'windows_all_closing',
    'windows_all_closing',
  ],
  vent: [{ action: 'vent' }, 'windows_venting', 'windows_vent_failed'],
} as const;

export async function moveAllWindows(how: keyof typeof ALL) {
  const [body, done, failed] = ALL[how];
  const r = await command('window', body);
  if (r.success)
    AREAS.slice(0, 4).forEach(area =>
      effect({ kind: 'window', area, open: how !== 'close' }),
    );
  tell(r, say(done), say(failed));
}

// ---- Seats

/** Seat 0 is the driver's; the driver sits on the left unless the car is right-hand drive. */
export const onLeft = (seat: number, rhd: boolean) => (seat === 0) !== rhd;

const seatSonar = (seat: number, color: string, higher = 0) =>
  sonar(onLeft(seat, get().rhd) ? 0.5 : -0.5, 0.4 + higher, 0.2, color);

const LEVELS = ['', 'level_low', 'level_high', 'level_max'];
const GLOW = {
  heat: ['', '#FF8C00', '#FF4500', '#FF4500'],
  cool: ['', '#87CEEB', '#00BFFF', '#87CEEB'],
};

export function stepSeat(kind: 'heat' | 'cool', seat: number) {
  const s = get();
  const top = kind === 'heat' ? s.heatTop : s.coolTop;
  const now = s[kind][seat] || 0;
  const level = now >= top ? 0 : now + 1;
  const put = (list: number[], v: number) =>
    list.map((old, i) => (i === seat ? v : old));
  // Heating and cooling one seat rule each other out.
  const heat = put(s.heat, kind === 'heat' ? level : 0);
  const cool = put(s.cool, kind === 'cool' ? level : 0);
  change(
    'seats',
    { heat, cool },
    () =>
      command('seat', {
        action: kind === 'heat' ? 'heating' : 'ventilation',
        position: seat + 1,
        level,
        driverHeat: heat[0] || 0,
        driverVent: cool[0] || 0,
        passengerHeat: heat[1] || 0,
        passengerVent: cool[1] || 0,
      }),
    r => {
      if (!r.success) return tell(r, undefined, say('ac_command_failed'));
      tell({
        ...r,
        message: level
          ? say(`seat_${kind}_level`, { level: say(LEVELS[level]) })
          : say(`seat_${kind}_off`),
      });
      if (!level) return;
      seatSonar(seat, GLOW[kind][level]);
      if (level === 2)
        setTimeout(() => seatSonar(seat, GLOW[kind][2], 0.2), 120);
    },
  );
}

export function switchWheelHeat() {
  const wheel = !get().wheel;
  const key = wheel ? 'steering_heat_on' : 'steering_heat_off';
  change(
    'wheel',
    { wheel },
    () => command('climate', { action: key }),
    r => tell(r, say(key), say('ac_command_failed')),
  );
}

/** Held back on purpose: nothing was sent, so it's no error. */
const HELD = /^seat_memory_(moving|just_sent|unreadable|busy)$/;

export async function seatMemory(pos: number, save: boolean) {
  seatSonar(0, save ? '#00D4AA' : '#00BFFF');
  const r = await command<{ reason: string }>('seat', {
    action: save ? 'save' : 'position',
    position: pos,
  });
  const held = !r.success && HELD.exec(r.reason ?? '');
  if (held) return showToast(say(`seat_memory_held_${held[1]}`), 'info');
  const done = say(save ? 'seat_memory_saved' : 'seat_memory_position', {
    pos,
  });
  tell(
    // The car's own words only say "sent".
    r.success ? { ...r, message: done } : r,
    done,
    say(save ? 'seat_memory_save_failed' : 'seat_memory_recall_failed', {
      pos,
    }),
  );
}

// ---- Lights and driver aids

type Aid = 'drl' | 'cabin' | 'slw' | 'cpd';
const AIDS: Record<
  Aid,
  [path: string, body: (on: boolean) => object, text: string]
> = {
  drl: ['lights', enable => ({ target: 'dayTimeLight', enable }), 'drl'],
  cabin: [
    'lights',
    enable => ({ target: 'readingLight', enable }),
    'cabin_light',
  ],
  slw: ['adas', enable => ({ target: 'speedLimitWarning', enable }), 'slw'],
  cpd: [
    'setting',
    on => ({ target: 'childPresenceDetection', value: on ? 1 : 2 }),
    'cpd',
  ],
};

export async function switchAid(aid: Aid) {
  const on = !get()[aid];
  const [path, body, text] = AIDS[aid];
  if (aid === 'drl') sonar(0, 0.6, 2, on ? '#FF6B35' : '#1A1A1E');
  const r = await command(path, body(on));
  if (r.success) {
    // The cabin light's own reading lags behind.
    if (aid === 'cabin') hold('cabin', 10000);
    set({ [aid]: on });
  }
  const words = aid === 'cabin' ? ['on', 'off'] : ['enabled', 'disabled'];
  tell(r, say(`${text}_${words[on ? 0 : 1]}`), say(`${text}_failed`));
}

let ambientBusy = false;
let ambientNext: object | null = null;
let ambientTimer: ReturnType<typeof setTimeout> | undefined;

/** One at a time; while one is under way only the newest choice waits. */
async function sendAmbient(body: object) {
  if (ambientBusy) return void (ambientNext = body);
  ambientBusy = true;
  hold('ambient', 15000);
  const r = await command<{ colour: number }>('lights', body);
  ambientBusy = false;
  const next = ambientNext;
  ambientNext = null;
  if (next) return void sendAmbient(next);
  hold('ambient', r.success ? 3000 : 0);
  if (r.success && typeof r.colour === 'number') set({ ambient: r.colour });
  tell(r, say('ambient_set'), say('ambient_failed'));
}

export function pickAmbient(value: number) {
  set({ ambient: value });
  hold('ambient', 15000);
  clearTimeout(ambientTimer);
  ambientTimer = setTimeout(
    () => sendAmbient({ target: 'ambientColour', value }),
    350,
  );
}
export function pickAmbientRgb(rgb: string) {
  clearTimeout(ambientTimer);
  sendAmbient({ target: 'ambientColour', rgb });
}

// ---- Exterior speaker

const TONE = '/api/audio/avas-tone';
const ENGINE = '/api/audio/engine-sound';

export async function playTone(pattern: number) {
  sonar(0, 0.6, 0, '#FBBF24');
  tell(await post(TONE, { pattern }), say('avas_playing'), say('avas_failed'));
}
export async function stopTone() {
  tell(
    await post(TONE, { stop: true }),
    say('avas_stopped'),
    say('avas_failed'),
  );
}

export const useSound = create<{
  missing: boolean;
  engine: boolean;
  on: boolean;
  preset: number;
}>(() => ({ missing: false, engine: true, on: false, preset: 1 }));

let engineReads = 0;
export async function readSound() {
  const mine = ++engineReads;
  let s: EngineSound | null = null;
  try {
    s = await getEngineSound();
  } catch {
    // Said by the hint.
  }
  if (mine !== engineReads) return;
  if (!s || s.success === false) return useSound.setState({ missing: true });
  if (s.avasAvailable === false)
    return useSound.setState({ missing: true, engine: false });
  useSound.setState({
    missing: false,
    engine: !!s.supported,
    on: s.on === true,
    ...(s.preset && s.preset >= 1 && { preset: s.preset }),
  });
}

export async function switchEngine() {
  const { on, preset } = useSound.getState();
  const r = await post(ENGINE, { on: !on, preset });
  if (r.success) useSound.setState({ on: !on });
  tell(r, say('engine_sound'), say('avas_failed'));
}
export async function stepEngine(by: 1 | -1) {
  const r = await post<EngineSound>(ENGINE, {
    preset: Math.max(1, useSound.getState().preset + by),
  });
  if (r.success && r.preset && r.preset >= 1)
    useSound.setState({ preset: r.preset });
}
