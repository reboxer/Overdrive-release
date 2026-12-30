// Browser: what a formula comes to with the readings of now. Unknown readings make the result unknown, never zero.
import { clamp } from '@lib/values';
import { between, fade, mix, ramp } from './colour';
import { channelOf, type Node } from './parse';
import type { Lookup } from './types';
import {
  bounded,
  FEET_PER_METRE,
  fixed,
  isColour,
  KM_PER_MILE,
  MAX_NUMBER,
  mqttValue,
  num,
  sameValue,
  shown,
  textOf,
  truthy,
  tyreText,
  YARDS_PER_METRE,
} from './values';

/** `mark`: the decimal mark fmt() and tyre() write in text that is only shown; what is compared keeps its '.'. */
export function evaluate(node: Node, lookup: Lookup, mark?: string): unknown {
  return bounded(valueOf(node, lookup, mark));
}

function valueOf(n: Node, lookup: Lookup, mark?: string): unknown {
  switch (n.kind) {
    case 'value':
      return n.value;
    case 'name':
      return lookup(n.name);
    case 'unary': {
      const a = valueOf(n.a, lookup);
      if (n.op === '!') return !truthy(a);
      const x = num(a);
      return x === null ? null : -x;
    }
    case 'choice':
      return valueOf(truthy(valueOf(n.test, lookup)) ? n.a : n.b, lookup, mark);
    case 'binary':
      return binary(n.op, n.a, n.b, lookup, mark);
    case 'call':
      return call(n.fn, n.args, lookup, mark);
  }
}

const SUMS: Record<string, (x: number, y: number) => number | boolean | null> =
  {
    '+': (x, y) => x + y,
    '-': (x, y) => x - y,
    '*': (x, y) => x * y,
    '/': (x, y) => (y ? x / y : null),
    '%': (x, y) => (y ? x % y : null),
    '<': (x, y) => x < y,
    '<=': (x, y) => x <= y,
    '>': (x, y) => x > y,
    '>=': (x, y) => x >= y,
  };

function binary(
  op: string,
  left: Node,
  right: Node,
  lookup: Lookup,
  mark?: string,
): unknown {
  if (op === '&&' || op === '||') {
    const a = valueOf(left, lookup, mark);
    return truthy(a) === (op === '&&') ? valueOf(right, lookup, mark) : a;
  }
  const equality = op === '==' || op === '!=';
  const [a, b] = [left, right].map(n =>
    valueOf(n, lookup, equality ? undefined : mark),
  );
  if (a == null || b == null) return null;
  if (equality) return sameValue(a, b) === (op === '==');
  if (op === '+' && (typeof a === 'string' || typeof b === 'string'))
    return textOf(a) + textOf(b);
  const x = num(a);
  const y = num(b);
  return x === null || y === null ? null : SUMS[op](x, y);
}

const inMiles = (convert: (x: number) => number, plain = (x: number) => x) =>
  function ([x]: number[], miles: boolean) {
    return miles ? convert(x) : plain(x);
  };
/** Functions of numbers: without all of them known there is no result. */
const MATHS: Record<string, (x: number[], miles: boolean) => number> = {
  min: x => Math.min(...x),
  max: x => Math.max(...x),
  clamp: ([x, least, most]) => Math.min(Math.max(x, least), most),
  lerp: ([a, b, t]) => a + (b - a) * t,
  abs: ([x]) => Math.abs(x),
  round: ([x]) => Math.round(x),
  floor: ([x]) => Math.floor(x),
  ceil: ([x]) => Math.ceil(x),
  sqrt: ([x]) => Math.sqrt(x),
  pow: ([x, y]) => x ** y,
  sin: ([x]) => Math.sin(x),
  cos: ([x]) => Math.cos(x),
  // Readings come in km, km/h, m and Wh/km.
  dist: inMiles(km => km / KM_PER_MILE),
  near: inMiles(m => m * YARDS_PER_METRE),
  height: inMiles(m => m * FEET_PER_METRE),
  consumption: inMiles(
    wh => (wh * KM_PER_MILE) / 10,
    wh => wh / 10,
  ),
};

function call(
  fn: string,
  args: Node[],
  lookup: Lookup,
  mark?: string,
): unknown {
  if (fn === 'mqtt') return mqttValue(lookup(`mqtt:${channelOf(args)}`));
  const v = args.map(a => valueOf(a, lookup, mark));
  const x = v.map(num);
  switch (fn) {
    case 'known':
      return v[0] != null;
    case 'ifknown':
      return v[0] ?? v[1];
    case 'fmt':
      return x[0] === null
        ? '–'
        : shown(fixed(x[0], clamp(x[1] ?? 0, 0, 3)), mark);
    case 'ramp':
      return along(x[0], x.slice(1), v.slice(1));
    case 'mix':
      return isColour(v[0]) && isColour(v[1]) && x[2] !== null
        ? { col: mix(v[0].col, v[1].col, x[2]) }
        : null;
    case 'alpha':
      return isColour(v[0]) && x[1] !== null
        ? { col: fade(v[0].col, x[1]) }
        : null;
    case 'tyre':
      return x[0] === null || Math.abs(x[0]) > MAX_NUMBER
        ? null
        : tyreText(x[0], lookup('tyre_unit'), mark);
  }
  const known = x.filter(a => a !== null);
  if (known.length < x.length) return null;
  const result = MATHS[fn](known, truthy(lookup('miles')));
  return Number.isFinite(result) ? result : null;
}

/** ramp(x, 0, red, 50, amber, …): the colour, or the number, x has reached between its stops. */
function along(
  x: number | null,
  numbers: (number | null)[],
  values: unknown[],
): unknown {
  const pairs = Math.floor(values.length / 2);
  const pick = <T>(list: T[], second: number) =>
    Array.from({ length: pairs }, (_, i) => list[2 * i + second]);
  const stops = pick(numbers, 0).filter(s => s !== null);
  if (x === null || stops.length < pairs) return null;
  const colours = pick(values, 1).filter(isColour);
  if (colours.length === pairs)
    return {
      col: ramp(
        stops,
        colours.map(c => c.col),
        x,
      ),
    };
  const ys = pick(numbers, 1).filter(y => y !== null);
  if (ys.length < pairs) return null;
  const [i, k] = between(stops, x);
  return k ? ys[i] + (ys[i + 1] - ys[i]) * k : ys[i];
}
