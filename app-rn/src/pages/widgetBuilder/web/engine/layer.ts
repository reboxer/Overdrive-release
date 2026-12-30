// Browser: one layer of a file made ready: its formulas read once, and what they come to now.
import { finite } from '@lib/values';
import {
  choicesOf,
  kindsOf,
  partsOf,
  TYPES,
  type LayerType,
} from './layerTypes';
import {
  collect,
  collectChannels,
  parse,
  template,
  type Hole,
  type Node,
} from './parse';
import type { Spring } from './spring';
import type { Layer } from './types';
import { MAX_NUMBER, wordOf } from './values';

/** A property as written: a formula, words with live holes, or a plain value. */
export interface BuiltProp {
  /** Follows the readings. */
  bound: boolean;
  node?: Node;
  parts?: (string | Hole)[];
  plain?: unknown;
}

export interface BuiltLayer {
  src: Layer;
  type: string;
  /** Missing for a kind this version doesn't know. */
  def?: LayerType;
  props: Record<string, BuiltProp>;
  /** Why a property can't be read (an ExprError). */
  errors: Record<string, unknown>;
  /** What each property comes to with the readings bound last. */
  vals: Record<string, unknown>;
  springs: Record<string, Spring>;
  /** What its formulas read. */
  names: Set<string>;
  channels: Set<string>;
  /** Earlier readings, for a trace. */
  history: { t: number; v: number }[];
  /** Goes up whenever it looks different. */
  frame: number;
  /** Animates on its own. */
  loop: boolean;
  editorHidden?: boolean;
}

const FORMULA_KINDS = ['num', 'col', 'txt', 'bool'];
const MAX_PLACE = 10000;

const limit = (v: number, most: number) => Math.min(most, Math.max(-most, v));

function buildProp(raw: unknown, kind: string): BuiltProp {
  if (finite(raw) && kind === 'geo')
    return {
      bound: false,
      plain: Math.round(limit(raw, MAX_PLACE) * 1000) / 1000,
    };
  if (!FORMULA_KINDS.includes(kind)) {
    return { bound: false, plain: choicesOf(kind) ? wordOf(raw) : raw };
  }
  if (finite(raw)) return { bound: false, plain: limit(raw, MAX_NUMBER) };
  if (typeof raw === 'string') {
    if (raw.startsWith('=')) return { bound: true, node: parse(raw.slice(1)) };
    if (kind === 'txt' && raw.includes('{')) {
      const parts = template(raw);
      return { bound: parts.some(p => typeof p !== 'string'), parts };
    }
  }
  return { bound: false, plain: raw };
}

const nodesOf = ({ node, parts = [] }: BuiltProp): Node[] => [
  ...(node ? [node] : []),
  ...parts.flatMap(p => (typeof p === 'string' ? [] : [p.node])),
];

export function buildLayer(src: Layer): BuiltLayer {
  const type = src?.type;
  const def = typeof type === 'string' ? TYPES[type] : undefined;
  const layer: BuiltLayer = {
    src,
    type,
    def,
    props: {},
    errors: {},
    vals: {},
    springs: {},
    names: new Set(),
    channels: new Set(),
    history: [],
    frame: 0,
    loop: type === 'pulse',
  };
  if (!def) return layer;
  for (const [key, kind] of Object.entries(kindsOf(def))) {
    if (src[key] == null) continue;
    try {
      const prop = buildProp(src[key], kind);
      if (key === 'phase' && typeof prop.plain === 'string')
        prop.plain = wordOf(prop.plain);
      layer.props[key] = prop;
      for (const node of nodesOf(prop)) {
        collect(node, layer.names);
        collectChannels(node, layer.channels);
      }
    } catch (e) {
      layer.errors[key] = e;
    }
  }
  return layer;
}

// ── where it is, in the widget's own units ──

export type Box = [x: number, y: number, width: number, height: number];

/** Where each part of the car is on the built-in widget that draws it. */
const PART_BOXES: Record<string, Box> = {
  body: [158, 45, 233, 94],
  pack: [235, 76, 82, 38],
  motors: [167, 51, 214, 76],
  tyres: [155, 6, 246, 172],
  pressures: [198, 23, 152, 138],
  flow: [191, 45, 166, 94],
  port: [267, 101, 14, 44],
};
/** What the car or road layer shows of the drawing it is cut from. */
export function cropOf({ type, src, props }: BuiltLayer): Box {
  if (type === 'road')
    return props.side?.plain === 'right'
      ? [43, 21, 357, 163]
      : [0, 21, 357, 163];
  const boxes = [...partsOf(src)].map(p => PART_BOXES[p]);
  const left = Math.min(...boxes.map(b => b[0]));
  const top = Math.min(...boxes.map(b => b[1]));
  const right = Math.max(...boxes.map(b => b[0] + b[2]));
  const bottom = Math.max(...boxes.map(b => b[1] + b[3]));
  return [left, top, right - left, bottom - top];
}
export const scaleOf = (v: unknown) =>
  Math.min(8, Math.max(0.05, finite(v) ? v : 1));
