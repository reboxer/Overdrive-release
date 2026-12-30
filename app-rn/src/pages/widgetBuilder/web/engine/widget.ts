// Browser: a widget file as the car runs it: it takes readings, works out its formulas and glides to the new values.
// The car's own is GlassCustomView; the two must behave alike.
import { clamp, finite } from '@lib/values';
import { COLOURS, parseColour } from './colour';
import { evaluate } from './evaluate';
import {
  buildLayer,
  cropOf,
  scaleOf,
  type Box,
  type BuiltLayer,
  type BuiltProp,
} from './layer';
import { SIZES } from './layerTypes';
import { BEFORE, textWidth, UNIT_GAP, UNIT_SIZE } from './measure';
import type { Node } from './parse';
import { FEELS, Spring } from './spring';
import type { Look, Readings, Units, WidgetDoc } from './types';
import {
  fixed,
  isColour,
  num,
  shown,
  textOf,
  truthy,
  unitWord,
  UNIT_WORDS,
  wordOf,
} from './values';

export const MAX_LAYERS = 24;

/** Names of the language itself. The car puts the trip's or the charge's currency in the readings. */
export const BUILTINS = new Set([
  'night',
  'driving',
  'parked',
  'pi',
  'true',
  'false',
  'null',
  'currency',
  ...UNIT_WORDS,
]);

/** The values that glide, by kind of layer; text glides in its holes. */
const GLIDES: Record<string, string> = {
  ring: 'value',
  bar: 'value',
  capsule: 'level',
  shape: 'rotate',
  car: 'power',
  road: 'distance',
};
/** The car and the road keep their readings within what the car accepts. */
const LIMITS: Record<string, Record<string, [number, number]>> = {
  car: {
    power: [-2000, 2000],
    soc: [0, 100],
    fl: [0, 10],
    fr: [0, 10],
    rl: [0, 10],
    rr: [0, 10],
  },
  road: { distance: [0, 100000] },
};
/** Between two points of a trace: about one a second. */
const TRACE_GAP = 900;
/** While only a loop moves, 30 frames a second, as on the car. */
const LOOP_FRAME = 33;

/** A hole in a text with what it comes to. */
interface FilledHole {
  v: unknown;
  decimals: number;
}
/** Decoration that moves by itself, dots along the car's cables, and a serious hazard. */
type LoopKind = 'ambient' | 'drive' | 'urgent';

interface Env {
  driving: boolean;
  reduceMotion: boolean;
  stale: boolean;
  units: Units;
  /** The decimal mark, and the page's word for a unit. */
  mark: string;
  unitLabel: ((unit: string) => string) | null;
}

export const now = () => performance.now();

export class Widget {
  readonly w: number;
  readonly h: number;
  readonly theme: Look;
  readonly layers: BuiltLayer[];
  env: Env = {
    driving: false,
    reduceMotion: false,
    stale: false,
    units: { distance: 'km', tyre: 'psi' },
    mark: '.',
    unitLabel: null,
  };
  springsMoving = false;
  /** How long its loops have run, in seconds. */
  seconds = 0;
  private data: Readings = {};
  private bound = false;
  private readonly start = now();

  constructor(doc: WidgetDoc, theme: Look = 'night') {
    this.theme = theme;
    [this.w, this.h] = SIZES[wordOf(doc.size)] ?? SIZES.small;
    const layers = Array.isArray(doc.layers) ? doc.layers : [];
    this.layers = layers.slice(0, MAX_LAYERS).map(buildLayer);
  }

  get colours() {
    return COLOURS[this.theme];
  }

  // ── what it reads ──

  lookup = (name: string, data = this.data): unknown => {
    if (Object.hasOwn(data, name)) return data[name] ?? null;
    if (name === 'night') return this.theme === 'night';
    if (name === 'driving') return this.env.driving;
    if (name === 'parked') return !this.env.driving;
    if (name === 'pi') return Math.PI;
    if (UNIT_WORDS.includes(name)) return unitWord(name, this.env.units);
    const col = this.colours[name];
    return col === undefined ? null : { col };
  };

  /** Every name in its formulas, colours and built-ins included. */
  names(): string[] {
    return [...new Set(this.layers.flatMap(l => [...l.names]))];
  }
  /** The car's readings it uses. */
  signals(): string[] {
    return this.names().filter(
      n => !BUILTINS.has(n) && COLOURS.night[n] === undefined,
    );
  }
  mqttChannels(): string[] {
    return [...new Set(this.layers.flatMap(l => [...l.channels]))];
  }

  // ── new readings ──

  /** Works out every formula once; drawing only reads the results. */
  bind(data: Readings, animate: boolean): void {
    this.data = data;
    const instant = !animate || !this.bound || this.env.reduceMotion;
    for (const l of this.layers) {
      if (!l.def) continue;
      for (const [key, prop] of Object.entries(l.props))
        l.vals[key] = this.valueOf(l, key, prop);
      for (const [key, [least, most]] of Object.entries(LIMITS[l.type] ?? {})) {
        const v = num(l.vals[key]);
        if (v !== null) l.vals[key] = clamp(v, least, most);
      }
      this.glide(l, instant);
      if (l.type === 'spark') this.trace(l, num(l.vals.value), now());
      l.frame++;
    }
    this.bound = true;
  }

  private valueOf(l: BuiltLayer, key: string, prop: BuiltProp): unknown {
    // Only words on the glass get the page's decimal mark.
    const words = l.type === 'text' && (key === 'text' || key === 'unit');
    const of = (node: Node) =>
      evaluate(node, this.lookup, words ? this.env.mark : undefined);
    if (prop.node) return of(prop.node);
    return prop.parts
      ? prop.parts.map(p =>
          typeof p === 'string'
            ? p
            : { v: of(p.node), decimals: p.decimals ?? 0 },
        )
      : prop.plain;
  }

  private glide(l: BuiltLayer, instant: boolean) {
    const feel = FEELS[l.def?.object ? 'number' : wordOf(l.vals.motion)];
    if (!feel) return;
    const to = (key: string, value: unknown) => {
      const v = num(value);
      if (v === null) return;
      l.springs[key] ??= new Spring(v, feel);
      l.springs[key].set(v, instant);
    };
    if (l.type !== 'text') return to(GLIDES[l.type], l.vals[GLIDES[l.type]]);
    const { text } = l.vals;
    if (!Array.isArray(text)) return to('text', text);
    text.forEach((part, i) => to(`text${i}`, part.v));
  }

  /** Earlier readings, oldest first, so traces aren't empty. */
  seed(samples: { t: number; data: Readings }[]): void {
    for (const l of this.layers) {
      if (l.type !== 'spark' || !l.props.value) continue;
      const { node, plain } = l.props.value;
      l.history = [];
      for (const { t, data } of samples) {
        const v = node
          ? evaluate(node, name => this.lookup(name, data))
          : plain;
        this.trace(l, num(v), t);
      }
    }
  }

  private trace({ history, props }: BuiltLayer, v: number | null, t: number) {
    const last = history.at(-1);
    if (v === null || (last && t - last.t < TRACE_GAP)) return;
    history.push({ t, v });
    const oldest = t - traceSeconds(props.window?.plain) * 1000 - 1000;
    while (history.length > 2 && history[0].t < oldest) history.shift();
  }

  // ── moving ──

  /** `dt` seconds later; true while anything still moves. */
  step(dt: number): boolean {
    this.springsMoving = false;
    for (const l of this.layers) {
      const moving = Object.values(l.springs).filter(s => s.step(dt)).length;
      if (!moving) continue;
      l.frame++;
      this.springsMoving = true;
    }
    return this.springsMoving || this.loopRunning();
  }
  /** Moves the loops on to `time`; called for each frame that is drawn. */
  runLoops(time: number): void {
    this.seconds = (time - this.start) / 1000;
    for (const l of this.layers) if (this.isLooping(l)) l.frame++;
  }
  /** The least time between two frames. */
  get minFrameMs(): number {
    return this.springsMoving || !this.loopRunning() ? 0 : LOOP_FRAME;
  }

  private loopOf(l: BuiltLayer): LoopKind | null {
    if (!l.def || !this.visible(l)) return null;
    const { phase, power, ahead, severity } = l.vals;
    if (l.loop) return 'ambient';
    if (l.type === 'car')
      return phase === 'charging' || (phase === 'driving' && num(power))
        ? 'drive'
        : null;
    return l.type === 'road' && truthy(ahead) && severityOf(severity) >= 3
      ? 'urgent'
      : null;
  }
  private isLooping(l: BuiltLayer): boolean {
    const kind = this.loopOf(l);
    return kind !== null && this.allows(kind);
  }
  /** Old readings stop everything; driving stops what is only decoration. */
  allows(kind: LoopKind): boolean {
    const { stale, reduceMotion, driving } = this.env;
    if (stale || kind === 'urgent') return !stale;
    return !reduceMotion && (kind === 'drive' || !driving);
  }
  hasActiveLoop = () => this.layers.some(l => this.loopOf(l) !== null);
  loopRunning = () => this.layers.some(l => this.isLooping(l));

  // ── what drawing asks ──

  visible = (l: BuiltLayer) => !l.props.visible || truthy(l.vals.visible);

  /** null: no colour, on purpose. */
  colour<T extends number | null>(l: BuiltLayer, key: string, other: T) {
    const v = l.vals[key];
    if (isColour(v)) return v.col;
    if (v === 'none') return null;
    return typeof v === 'string'
      ? this.colours[v] ?? parseColour(v) ?? other
      : other;
  }

  /** The text or unit of a text layer as it is shown. */
  str(l: BuiltLayer, key: string): string {
    const v = l.vals[key];
    if (v === undefined) return '';
    if (Array.isArray(v))
      return v
        .map((p: string | FilledHole, i) =>
          typeof p === 'string' ? p : this.fill(p, l.springs[`${key}${i}`]),
        )
        .join('');
    const spring = l.springs[key];
    if (spring && num(v) !== null) return fixed(spring.value, 0);
    // The file keeps the motors' "rpm"; the page has its own word for it.
    if (key === 'unit' && v === 'rpm' && !l.props.unit.node)
      return this.env.unitLabel?.(v) ?? v;
    return textOf(v);
  }
  private fill({ v, decimals }: FilledHole, spring?: Spring): string {
    const n = num(v);
    if (n === null) return textOf(v);
    return shown(fixed(spring?.value ?? n, decimals), this.env.mark);
  }

  /** The box around a layer. */
  bounds(l: BuiltLayer): Box {
    const { src } = l;
    const at = (key: string, other: number) => {
      const v = src[key];
      return finite(v) ? v : other;
    };
    const x = at('x', 0);
    const y = at('y', 0);
    switch (l.type) {
      case 'ring':
      case 'pulse': {
        const ring = l.type === 'ring';
        const r = at('r', ring ? 54 : 80) + (ring ? at('width', 12) / 2 : 0);
        return [at('cx', 80) - r, at('cy', 92) - r, 2 * r, 2 * r];
      }
      case 'text': {
        const size = at('size', 24);
        const unit = this.str(l, 'unit');
        const w =
          textWidth(this.str(l, 'text'), at('weight', 600), size) +
          (unit ? size * UNIT_GAP + textWidth(unit, 500, size * UNIT_SIZE) : 0);
        const before = BEFORE[wordOf(src.align)] ?? 0;
        return [at('x', 26) - w * before, at('y', 100) - size * 0.8, w, size];
      }
      case 'car':
      case 'road': {
        const k = scaleOf(src.scale);
        const [, , w, h] = cropOf(l);
        return [x, y, w * k, h * k];
      }
      default:
        return [x, y, at('w', 40), at('h', 40)];
    }
  }
}

/** How far back a trace goes. */
export const traceSeconds = (v: unknown) => clamp(num(v) ?? 60, 10, 300);
/** 1 to 3; the last one flashes. */
export const severityOf = (v: unknown) => clamp(Math.round(num(v) ?? 1), 1, 3);
