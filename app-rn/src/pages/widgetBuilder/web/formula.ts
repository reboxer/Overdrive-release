// Browser: the formulas the simple choices write, and reading them back.
import type { Layer } from './engine/types';
import { hexOf } from './engine/colour';
import { isColour, num } from './engine/values';
import { evaluate } from './engine/evaluate';
import { CAR_AUTO, ROAD_AUTO, TYPES } from './engine/layerTypes';
import type { BuiltLayer } from './engine/layer';
import { Widget } from './engine/widget';
import { conversionOf, isNumeric, signalOf } from './signals';

const NAME = '[a-z_][a-z0-9_]*';

export const isFormula = (v: unknown): v is string =>
  typeof v === 'string' && v.startsWith('=');
const match = (v: unknown, pattern: string) =>
  typeof v === 'string' ? new RegExp(`^${pattern}$`).exec(v) : null;

/** "=soc / 100": a reading and what fills it. */
export function readFraction(v: unknown) {
  const m = match(v, `=(${NAME})\\s*/\\s*([\\d.]+)`);
  return m && { key: m[1], full: Number(m[2]) };
}
export const readSignal = (v: unknown) => match(v, `=(${NAME})`)?.[1] ?? null;

export interface TextReading {
  /** A car reading… */
  key?: string;
  /** …or a Home Assistant channel. */
  channel?: string;
  decimals: number;
}
/** "{soc:1}", "{dist(trip_km)}" or "{mqtt('garage')}" and nothing around it. */
export function readTextReading(v: unknown): TextReading | null {
  const ha = match(
    v,
    `\\{mqtt\\((['"])([A-Za-z0-9._-]{1,64})\\1\\)(?::\\d)?\\}`,
  );
  if (ha) return { channel: ha[2], decimals: 0 };
  const m = match(
    v,
    `\\{(?:(?:dist|near|height|consumption|tyre)\\((${NAME})\\)|(${NAME}))(?::(\\d))?\\}`,
  );
  return m && { key: m[1] || m[2], decimals: Number(m[3] ?? 0) };
}
/** In the car's own units; the unit is stored as a word the car fills in. */
export function textReading(key: string, decimals: number): Partial<Layer> {
  const c = conversionOf(key);
  // tyre() already writes its own decimals.
  const d = c?.fn === 'tyre' || !decimals ? '' : `:${decimals}`;
  return {
    text: `{${c?.fn ? `${c.fn}(${key})` : key}${d}}`,
    unit: (c ? `{${c.unit}}` : signalOf(key)?.unit) || undefined,
  };
}

const RAMP =
  ', 0, glowDanger, 10, glowDanger, 18, glowWarn, 26, glowWarn, 34, glowAccent)';
export interface Steps {
  key: string;
  red: number;
  amber: number;
  /** The battery widget's own smooth blend. */
  standard?: boolean;
}
export function readSteps(v: unknown): Steps | null {
  if (typeof v === 'string' && v.startsWith('=ramp(') && v.endsWith(RAMP)) {
    const key = v.slice(6, -RAMP.length);
    if (match(key, NAME)) return { key, red: 10, amber: 26, standard: true };
  }
  const m = match(
    v,
    `=(${NAME}) <= (-?[\\d.]+) \\? glowDanger : \\1 <= (-?[\\d.]+) \\? glowWarn : glowAccent`,
  );
  return m && { key: m[1], red: Number(m[2]), amber: Number(m[3]) };
}
export const steps = ({ key, red, amber }: Steps) =>
  `=${key} <= ${red} ? glowDanger : ${key} <= ${amber} ? glowWarn : glowAccent`;
export function firstSteps(key: string): string {
  if (key === 'soc') return `=ramp(soc${RAMP}`;
  const { min = 0, max = 100 } = signalOf(key) ?? {};
  const at = (share: number) => Math.round(min + (max - min) * share);
  return steps({ key, red: at(0.1), amber: at(0.3) });
}

/** When a layer shows, and the words for it. */
export const CONDITIONS: [string, string | undefined][] = [
  ['cond_always', undefined],
  ['cond_charging', '=is_charging'],
  ['cond_driving', '=driving'],
  ['cond_parked', '=!driving'],
  ['cond_low_battery', '=soc <= 20'],
  ['cond_hazard', '=hazard_ahead'],
  ['cond_clear', '=!hazard_ahead'],
  ['cond_tyre_low', '=min(tyre_fl, tyre_fr, tyre_rl, tyre_rr) < tyre_low_bar'],
  ['cond_night', '=night'],
  ['cond_day', '=!night'],
];

// ── what the car and road layers are connected to ──

export interface Feed {
  id: string;
  keys: string[];
  /** Another reading can take its place. */
  pick?: boolean;
  /** Or one of these, always. */
  fixed?: string[];
}
export const FEEDS: Record<string, Feed[]> = {
  car: [
    { id: 'power', keys: ['power'], pick: true },
    { id: 'soc', keys: ['soc'], pick: true },
    { id: 'phase', keys: ['phase'], fixed: ['parked', 'driving', 'charging'] },
    { id: 'tyres', keys: ['fl', 'fr', 'rl', 'rr'] },
  ],
  road: [
    {
      id: 'hazards',
      keys: ['ahead', 'hazard', 'distance', 'severity', 'count'],
    },
  ],
};

const autoOf = (type: string, key: string) =>
  (type === 'car' ? CAR_AUTO : ROAD_AUTO)[key];
const plain = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\s+/g, '').replace(/"/g, "'") : v;
/** Another way the automatic phase has been written. */
const PHASE_TOO =
  /^=is_charging\?'charging':(driving\|\|reversing|\(driving\|\|reversing\))\?'driving':'parked'$/;

const isAuto = (type: string, key: string, v: unknown) =>
  plain(v) === plain(autoOf(type, key)) ||
  (key === 'phase' && PHASE_TOO.test(String(plain(v))));

/** The choice a feed is on: auto, off, custom, sig:<reading> or fixed:<value>. */
export function feedChoice(layer: Layer, f: Feed): string {
  if (f.keys.every(k => layer[k] === undefined)) return 'off';
  if (f.keys.every(k => isAuto(layer.type, k, layer[k]))) return 'auto';
  const v = layer[f.keys[0]];
  const key = f.pick ? readSignal(v) : null;
  if (key && isNumeric(key)) return `sig:${key}`;
  return f.fixed?.includes(String(v)) ? `fixed:${v}` : 'custom';
}
export function feedPatch(
  layer: Layer,
  f: Feed,
  choice: string,
): Partial<Layer> {
  const [kind, value] = choice.split(':');
  if (kind === 'sig') return { [f.keys[0]]: `=${value}` };
  if (kind === 'fixed') return { [f.keys[0]]: value };
  return Object.fromEntries(
    f.keys.map(k => [k, kind === 'auto' ? autoOf(layer.type, k) : undefined]),
  );
}

// ── switching a property between a fixed value and a formula ──

/** The formula a property starts with. */
export function suggest(key: string, kind: string, v: unknown): string {
  if (kind === 'col')
    return '=ramp(soc, 0, glowDanger, 18, glowWarn, 34, glowAccent)';
  if (kind === 'bool') return '=is_charging';
  if (kind === 'num') {
    if (key === 'rotate') return '=lerp(-120, 120, clamp(speed / 160, 0, 1))';
    if (key === 'opacity') return '=parked ? 1 : 0.6';
    return `=${v ?? 'soc / 100'}`;
  }
  return v && !String(v).includes('{')
    ? `='${String(v).replace(/'/g, '')}'`
    : "=fmt(soc) + '%'";
}

/** The value a formula comes to now, as a fixed one. */
export function freeze(
  w: Widget,
  layer: BuiltLayer | undefined,
  key: string,
  kind: string,
): unknown {
  const v = layer?.vals[key];
  if (kind === 'num') {
    const n = num(v);
    return n === null ? undefined : Number(n.toFixed(4));
  }
  if (kind === 'bool') return v ? undefined : false;
  if (kind === 'col') {
    if (isColour(v)) return hexOf(v.col);
    return typeof v === 'string' ? v : 'text';
  }
  if (!layer) return '';
  // The file always writes '.', whatever the page shows.
  const node = layer.props[key]?.node;
  const said = node && evaluate(node, name => w.lookup(name));
  return typeof said === 'string' ? said : w.str(layer, key);
}

export const kindOf = (type: string, key: string) =>
  TYPES[type]?.props[key] ?? 'num';

/** Where a chosen reading or function goes in the formula being typed, and the caret after it. */
export function insert(
  text: string,
  what: string,
  from: number,
  to: number,
): { text: string; caret: number } {
  const fn = what.endsWith('()') ? what.slice(0, -2) : null;
  const lone = match(text.trim().toLowerCase(), NAME) !== null;
  // A function goes around a lone reading or the selection.
  if (fn && text.trim() && (lone || from !== to)) {
    const [a, b] = lone ? [0, text.length] : [from, to];
    const before = `${text.slice(0, a)}${fn}(${text.slice(a, b).trim()})`;
    return { text: before + text.slice(b), caret: before.length };
  }
  const inside = fn ? 1 : what === "mqtt('')" ? 2 : 0;
  const whole = from === 0 && to === text.length;
  if (!text.trim() || (!fn && lone) || whole)
    return { text: what, caret: what.length - inside };
  // Never glued to a neighbour.
  const before = text.slice(0, from);
  const after = text.slice(to);
  const head = before + (/[a-z0-9_)'"]$/i.test(before) ? ' ' : '') + what;
  return {
    text: head + (/^[a-z0-9_('"]/i.test(after) ? ' ' : '') + after,
    caret: head.length - inside,
  };
}
