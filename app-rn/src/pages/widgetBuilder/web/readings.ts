// Browser: brings readings to the widget on the preview: the car's own, or made-up ones that move by themselves.
import { getChannels, getChannelValues, getValues } from './customWidgets';
import { useBuilder, type BuilderState } from './builderStore';
import {
  MQTT_CHANNEL,
  mqttValue,
  now,
  Widget,
  type Readings,
  type Units,
} from './engine';
import { howShown, readings } from './signals';
import { secondLater, setupOf, type Situation } from './simulation';

const { getState: get, setState: set } = useBuilder;

const HISTORY = 320;
/** Two minutes, so traces aren't empty. */
const LEAD_IN = 120;
/** The most channels one request may ask for. */
const MAX_CHANNELS = 16;
/** The canvas has half as many pixels again, for the zoom. */
export const SHARPNESS = 1.5;

let history: { t: number; data: Readings }[] = [];
let bound = '';
/** Frames the preview drew since the last second. */
export const frames = { drawn: 0 };

export const isStale = (s: BuilderState) => (s.live ? s.fails >= 3 : s.stale);
export function isDriving(s: BuilderState): boolean {
  const d = s.live ? s.values : s.data;
  return !!(d.driving || d.reversing);
}

function remember(data: Readings, t = now()) {
  history.push({ t, data });
  if (history.length > HISTORY) history.shift();
}

function prepare(w: Widget, s: BuilderState) {
  Object.assign(w.env, howShown(), {
    driving: isDriving(s),
    stale: isStale(s),
    reduceMotion: s.reduceMotion,
    units: s.units,
  });
}

/** Makes the change and draws the widget afresh: its file, look or units are different. */
export function rebuild(patch: Partial<BuilderState> = {}) {
  set(patch);
  let s = get();
  const w = new Widget(s.doc, {
    theme: s.look,
    px: window.devicePixelRatio * SHARPNESS,
  });
  w.layers.forEach((l, i) => (l.editorHidden = s.hidden.includes(s.keys[i])));
  // Made-up channels start from what Home Assistant last sent.
  const heard = s.channels.filter(
    c => c.value !== null && !(`mqtt:${c.channel}` in s.data),
  );
  const wanted = w.mqttChannels();
  for (const { channel, value } of heard)
    if (wanted.includes(channel))
      set(x => ({ data: { ...x.data, [`mqtt:${channel}`]: String(value) } }));
  s = get();
  prepare(w, s);
  w.seed(history);
  const data = readings(s);
  bound = JSON.stringify(data);
  w.bind(data, false);
  set({ widget: w, beat: s.beat + 1 });
}

/** Makes the change and hands the widget its readings; it glides there unless its freshness changed. */
export function feed(patch: Partial<BuilderState> = {}) {
  set(patch);
  const s = get();
  const same = s.widget.env.stale === isStale(s);
  prepare(s.widget, s);
  const data = readings(s);
  const json = JSON.stringify(data);
  // Nothing new: nothing is drawn again.
  if (json === bound && same && !('reduceMotion' in patch)) return;
  bound = json;
  s.widget.bind(data, same);
  set({ beat: s.beat + 1 });
}

/** Once a second while the preview is on screen. */
export async function tick(): Promise<void> {
  const s = get();
  const patch: Partial<BuilderState> = { rate: frames.drawn };
  frames.drawn = 0;
  if (!s.live) patch.data = secondLater(s.situation, s.data);
  feed(patch);
  remember(readings());
}

export function startHistory() {
  const data = readings();
  const end = now();
  history = [];
  for (let i = LEAD_IN; i >= 1; i--) remember(data, end - i * 1000);
}

export function setSituation(id: Situation) {
  if (get().live) goLive(false);
  const setup = setupOf(id);
  set(s => ({ situation: id, data: { ...s.data, ...setup?.set } }));
  if (!setup?.drive) return feed();
  // Two minutes of earlier driving.
  const end = now();
  history = history.filter(h => h.t < end - (LEAD_IN + 1) * 1000);
  for (let i = LEAD_IN; i >= 1; i--) {
    set(s => ({ data: secondLater(id, s.data) }));
    remember(readings(), end - i * 1000);
  }
  rebuild();
}

/** A reading set by hand; what moved by itself stops there. */
export function setReading(key: string, value: unknown) {
  const s = get();
  const setup = setupOf(s.situation);
  feed({
    data: { ...s.data, [key]: value },
    ...((setup?.drive || setup?.charge) && { situation: 'manual' }),
  });
}

export const setMissing = (key: string, on: boolean) =>
  feed({
    missing: on
      ? [...get().missing, key]
      : get().missing.filter(k => k !== key),
  });

export const setUnits = (u: Partial<Units>) =>
  rebuild({ units: { ...get().units, ...u } });

export function goLive(on: boolean) {
  const s = get();
  if (on) {
    history = [];
    rebuild({ live: true, units: s.carUnits });
    return;
  }
  // The made-up readings go on from the car's.
  const known = Object.entries(s.values).filter(
    ([k, v]) => v !== null && k in s.data,
  );
  set({ live: false, data: { ...s.data, ...Object.fromEntries(known) } });
}

/** Numbers, flags and short text: text comes from outside the car. */
function cleanReading(v: unknown): string | number | boolean | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string')
    return v
      .replace(/\p{Cc}/gu, '')
      .trim()
      .slice(0, 256);
  return typeof v === 'boolean' ? v : null;
}
const clean = (values: Readings) =>
  Object.entries(values).map(([k, v]) => [k, cleanReading(v)] as const);

let tried = false;
/** Reads the car. The preview goes live by itself only on the first try. */
export async function readCar(): Promise<void> {
  const first = !tried;
  tried = true;
  const { live, canLive } = get();
  if (canLive && !live) return;
  const r = await getValues();
  if (!r.ok || !r.data.values) {
    // A failed read keeps the last values; a few in a row show as no fresh data.
    if (get().live) feed({ fails: get().fails + 1 });
    return;
  }
  const values: Readings = Object.fromEntries(clean(r.data.values));
  const channels = get().widget.mqttChannels().slice(0, MAX_CHANNELS);
  if (channels.length) {
    const heard = await getChannelValues(channels);
    const before = get().values;
    for (const c of channels) {
      const key = `mqtt:${c}`;
      values[key] = heard.ok
        ? cleanReading(heard.data.values?.[c])
        : before[key] ?? null;
    }
  }
  const patch = { values, fails: 0, canLive: true };
  if (get().live) return feed(patch);
  set(patch);
  if (first) goLive(true);
}

/** The Home Assistant channels to choose from. */
export async function loadChannels(): Promise<void> {
  const r = await getChannels();
  if (!r.ok || !Array.isArray(r.data.channels)) return;
  rebuild({
    channels: r.data.channels
      .filter(c => MQTT_CHANNEL.test(c?.channel))
      .map(c => ({
        channel: c.channel,
        value: mqttValue(cleanReading(c.value)),
      })),
  });
}
