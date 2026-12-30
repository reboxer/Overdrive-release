// Shared: charging from vehicle control: the schedule, the limit, the AC current and power out (V2L).
import { create } from 'zustand';
import {
  command,
  getAcCurrent,
  getChargeCap,
  getChargingSchedule,
  getV2l,
  type AcCurrent,
  type ChargeCap,
  type V2l,
} from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { needCloud, tell } from './vehicleStore';

const say = (key: string) => tr(`vehicle_control.${key}`);

export type Repeat = 'once' | 'daily' | 'custom';
type Job = 'toggle' | 'start' | 'save';

interface Charging {
  schedule: {
    supported: boolean;
    enabled: boolean | null;
    start: string;
    end: string;
    untilFull: boolean;
    repeat: Repeat;
    /** 0 is Monday. */
    days: number[];
  };
  busy: Job | null;
  cap: ChargeCap;
  /** The slider while it moves. */
  capDrag: number | null;
  current: AcCurrent;
  currentBusy: boolean;
  v2l: V2l;
  v2lBusy: boolean;
  /** Kept once the car had it, so a missed reading doesn't take the section away. */
  v2lSeen: boolean;
  v2lOn: boolean;
}
export const useCarCharging = create<Charging>(() => ({
  schedule: {
    supported: true,
    enabled: null,
    start: '22:00',
    end: '06:00',
    untilFull: false,
    repeat: 'daily',
    days: [],
  },
  busy: null,
  cap: {},
  capDrag: null,
  current: {},
  currentBusy: false,
  v2l: {},
  v2lBusy: false,
  v2lSeen: false,
  v2lOn: false,
}));
const get = useCarCharging.getState;
const set = useCarCharging.setState;

// ---- Schedule

let edited = false;
let revision = 0;
let reads = 0;

export async function readSchedule() {
  const mine = ++reads;
  const seen = revision;
  const data = await getChargingSchedule().catch(() => null);
  if (mine !== reads || seen !== revision || edited || get().busy) return;
  if (!data?.success) return;
  const way = data.chargeWay || 'e';
  set({
    schedule: {
      supported: data.supported !== false,
      enabled: data.enabled ?? null,
      start: data.startChargeTime || '',
      end:
        data.endChargeTime && data.endChargeTime !== 'full'
          ? data.endChargeTime
          : '',
      untilFull: data.endChargeTime === 'full',
      repeat: way === 's' ? 'once' : way === 'e' ? 'daily' : 'custom',
      days: /^[se]$/.test(way)
        ? []
        : way
            .split(',')
            .map(Number)
            .filter(d => d >= 0 && d <= 6),
    },
  });
}

export function editSchedule(edit: Partial<Charging['schedule']>) {
  const { busy, schedule } = get();
  if (busy) return;
  edited = true;
  revision++;
  const next = { ...schedule, ...edit };
  if (edit.repeat === 'custom' && next.days.length % 7 === 0)
    next.days = [0, 1, 2, 3, 4];
  set({ schedule: next });
}

const patch = (schedule: Partial<Charging['schedule']>) =>
  set(s => ({ schedule: { ...s.schedule, ...schedule } }));

async function run(job: Job, path: string, body: object) {
  revision++;
  set({ busy: job });
  const r = await command(path, body);
  set({ busy: null });
  return r;
}

export async function switchSchedule() {
  if (!needCloud() || get().busy) return;
  const enabled = !get().schedule.enabled;
  const r = await run('toggle', 'charging-schedule', { enabled });
  if (r.success) patch({ enabled });
  tell(r);
}

export async function startCharging() {
  if (!needCloud() || get().busy) return;
  const r = await run('start', 'start-charging', {});
  tell(r);
  if (r.success) readSchedule();
}

export async function saveSchedule() {
  if (!needCloud() || get().busy) return;
  const s = get().schedule;
  if (s.repeat === 'custom' && !s.days.length)
    return tell({ success: false, error: say('pick_a_day') });
  const enabled = s.enabled !== false;
  const r = await run('save', 'charging-schedule', {
    startChargeTime: s.start || '22:00',
    endChargeTime: s.untilFull ? 'full' : s.end || '06:00',
    chargeWay:
      s.repeat === 'once' ? 's' : s.repeat === 'daily' ? 'e' : s.days.join(','),
    enabled,
  });
  if (r.success) {
    edited = false;
    patch({ enabled });
  }
  tell(r, say('schedule_saved'), say('schedule_save_failed'));
}

// ---- Limit

let capMoves = 0;
let capBusy = 0;
let capTimer: ReturnType<typeof setTimeout> | undefined;

export async function readCap() {
  const seen = capMoves;
  const data = await getChargeCap().catch(() => null);
  if (!data?.success || seen !== capMoves || capBusy) return;
  const { percent } = data;
  set({
    cap: {
      ...data,
      percent: percent && percent >= 50 && percent <= 100 ? percent : null,
    },
  });
}

async function sendCap(
  mine: number,
  body: { enabled?: boolean; percent?: number },
) {
  const r = await command<ChargeCap>('charge-cap', body);
  if (mine !== capMoves) return;
  capBusy = 0;
  set({ capDrag: null });
  if (r.success)
    set(({ cap }) => ({
      cap: {
        supported: r.supported ?? cap.supported,
        minimumPercent: r.minimumPercent ?? cap.minimumPercent,
        maximumPercent: r.maximumPercent ?? cap.maximumPercent,
        enabled: body.enabled === undefined ? cap.enabled : r.enabled ?? null,
        percent:
          r.percent && r.percent >= 50 && r.percent <= 100
            ? r.percent
            : cap.percent,
      },
    }));
  else readCap();
  tell(r);
}

export function switchCap() {
  clearTimeout(capTimer);
  capBusy = ++capMoves;
  sendCap(capBusy, { enabled: !get().cap.enabled });
}

export function dragCap(percent: number) {
  clearTimeout(capTimer);
  capBusy = ++capMoves;
  const mine = capBusy;
  set({ capDrag: percent });
  capTimer = setTimeout(() => sendCap(mine, { percent }), 350);
}

// ---- AC current

let currentReads = 0;

const legal = (state: unknown) =>
  typeof state === 'number' && state >= 1 && state <= 5 ? state : null;

export async function readCurrent() {
  const mine = ++currentReads;
  const data = await getAcCurrent().catch(() => null);
  if (mine !== currentReads || get().currentBusy) return;
  set(({ current }) => ({
    current: data?.success
      ? {
          supported: data.supported ?? current.supported,
          available: data.available === true,
          state: legal(data.state),
        }
      : { ...current, available: false },
  }));
}

export async function setCurrent(state: number) {
  if (get().currentBusy) return;
  currentReads++;
  set({ currentBusy: true });
  const r = await command<AcCurrent>('ac-charge-current-limit', { state });
  set(({ current }) => ({
    currentBusy: false,
    current: legal(r.state)
      ? {
          state: r.state,
          supported: r.supported !== false,
          available: r.available !== false,
        }
      : {
          ...current,
          ...(r.supported === false
            ? { supported: false }
            : r.available === false && { available: false }),
        },
  }));
  tell(r);
}

// ---- V2L

const V2L_STATES = ['off', 'starting', 'running', 'stopping'];
export const v2lKnown = (v: V2l) => V2L_STATES.includes(v.state ?? '');

const showV2l = (v2l: V2l) =>
  set(s => ({
    v2l,
    v2lSeen: s.v2lSeen || v2l.supported === true,
    v2lOn: v2lKnown(v2l)
      ? v2l.state === 'running' || v2l.state === 'starting'
      : s.v2lOn,
  }));

export async function readV2l() {
  const data = await getV2l().catch(() => null);
  if (data?.success && !get().v2lBusy) showV2l(data);
}

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function switchV2l() {
  if (get().v2lBusy) return;
  await sendV2l(get().v2l.state === 'off');
}

/** For the switch and for camp mode. */
export async function sendV2l(start: boolean) {
  set({ v2lBusy: true });
  const r = await command<{ v2l: V2l }>('v2l', {
    action: start ? 'start' : 'stop',
  });
  set({ v2lBusy: false });
  if (r.v2l) showV2l(r.v2l);
  tell(r);
  if (r.success) followV2l(start ? 'running' : 'off');
}

async function followV2l(want: string) {
  for (let i = 0; i < 5 && get().v2l.state !== want; i++) {
    await wait(2000);
    await readV2l();
  }
}
