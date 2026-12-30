// Browser: the formulas of widget files, read into a tree. The car reads the same language (CustomExpr): what one
// takes the other must take, and nothing more.
import { parseColour } from './colour';
import { table } from './types';
import { MQTT_CHANNEL, type Colour } from './values';

export type Node =
  | { kind: 'value'; value: number | string | boolean | null | Colour }
  | { kind: 'name'; name: string }
  | { kind: 'unary'; op: string; a: Node }
  | { kind: 'binary'; op: string; a: Node; b: Node }
  | { kind: 'choice'; test: Node; a: Node; b: Node }
  | { kind: 'call'; fn: string; args: Node[] };

/** `code` picks the words that explain it (problems.tsx); `arg` is what it is about. */
export class ExprError extends Error {
  constructor(readonly code: string, readonly arg?: unknown) {
    super(code);
  }
}

export const MAX_EXPR = 400;
const MAX_DEPTH = 64;

/** How many values each function takes. */
const TAKES = table<[least: number, most: number]>({
  min: [1, 8],
  max: [1, 8],
  clamp: [3, 3],
  lerp: [3, 3],
  abs: [1, 1],
  round: [1, 1],
  floor: [1, 1],
  ceil: [1, 1],
  sqrt: [1, 1],
  pow: [2, 2],
  sin: [1, 1],
  cos: [1, 1],
  known: [1, 1],
  ifknown: [2, 2],
  fmt: [1, 2],
  ramp: [3, 31],
  mix: [3, 3],
  alpha: [2, 2],
  dist: [1, 1],
  near: [1, 1],
  height: [1, 1],
  consumption: [1, 1],
  tyre: [1, 1],
  mqtt: [1, 1],
});
/** What binds tighter has a higher number. */
const RANK = table<number>({
  '||': 1,
  '&&': 2,
  '==': 3,
  '!=': 3,
  '<': 4,
  '<=': 4,
  '>': 4,
  '>=': 4,
  '+': 5,
  '-': 5,
  '*': 6,
  '/': 6,
  '%': 6,
});
const WORDS = table<boolean | null>({ true: true, false: false, null: null });

interface Token {
  is: 'value' | 'name' | 'op' | 'end';
  text: string;
  value?: number | string | Colour;
}

const TOKEN =
  /(?<number>[\d.]+)|(?<name>[A-Za-z_]\w*)|(?<quote>['"])(?<string>.*?)\k<quote>|(?<colour>#\w*)|(?<op>\|\||&&|[=!<>]=|[-?:+*/%<>!(),])/sy;

function tokens(source: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  while (at < source.length) {
    if (' \t\r\n'.includes(source[at])) {
      at++;
      continue;
    }
    TOKEN.lastIndex = at;
    const found = TOKEN.exec(source)?.groups;
    if (!found)
      throw /['"]/.test(source[at])
        ? new ExprError('unclosed')
        : new ExprError('char', source[at]);
    at = TOKEN.lastIndex;
    const { number, name, string, colour, op } = found;
    if (number !== undefined) {
      const value = Number(number);
      if (!Number.isFinite(value)) throw new ExprError('number');
      out.push({ is: 'value', text: number, value });
    } else if (colour !== undefined) {
      const col = parseColour(colour);
      if (col === null) throw new ExprError('colour', colour);
      out.push({ is: 'value', text: colour, value: { col } });
    } else if (string !== undefined)
      out.push({ is: 'value', text: string, value: string });
    else out.push(name ? { is: 'name', text: name } : { is: 'op', text: op });
  }
  return [...out, { is: 'end', text: '' }];
}

export function parse(source: string): Node {
  if (source.length > MAX_EXPR) throw new ExprError('long', MAX_EXPR);
  const list = tokens(source);
  let at = 0;
  let depth = 0;

  const isOp = (op: string) => list[at].is === 'op' && list[at].text === op;
  const skip = (op: string) => isOp(op) && !!++at;
  const expect = (op: string) => {
    if (!skip(op)) throw new ExprError('expect', op);
  };
  /** Counted at the same places as the car does. */
  const nested = <T>(read: () => T): T => {
    if (++depth > MAX_DEPTH) throw new ExprError('deep', MAX_DEPTH);
    const result = read();
    depth--;
    return result;
  };

  const choice = (): Node =>
    nested(() => {
      const test = binary(1);
      if (!skip('?')) return test;
      const a = choice();
      expect(':');
      return { kind: 'choice', test, a, b: choice() };
    });

  function binary(least: number): Node {
    let a = unary();
    for (;;) {
      const { is, text: op } = list[at];
      const rank = is === 'op' ? RANK[op] ?? 0 : 0;
      if (rank < least) return a;
      at++;
      a = { kind: 'binary', op, a, b: binary(rank + 1) };
    }
  }

  function unary(): Node {
    if (!isOp('-') && !isOp('!')) return single();
    const op = list[at++].text;
    return nested(() => ({ kind: 'unary', op, a: unary() }));
  }

  function single(): Node {
    const token = list[at++];
    const { is, text, value } = token;
    if (is === 'end') throw new ExprError('end');
    if (value !== undefined) return { kind: 'value', value };
    if (is === 'name') {
      if (skip('(')) return call(text);
      return text in WORDS
        ? { kind: 'value', value: WORDS[text] }
        : { kind: 'name', name: text };
    }
    if (text !== '(') throw new ExprError('unexpected', text);
    const inside = choice();
    expect(')');
    return inside;
  }

  function call(fn: string): Node {
    const takes = TAKES[fn];
    if (!takes) throw new ExprError('fn', fn);
    const args: Node[] = [];
    if (!isOp(')'))
      do args.push(choice());
      while (skip(','));
    expect(')');
    if (fn === 'mqtt' && !channelOf(args)) throw new ExprError('mqtt');
    if (args.length < takes[0] || args.length > takes[1])
      throw new ExprError('arity', [fn, ...takes]);
    return { kind: 'call', fn, args };
  }

  const tree = choice();
  if (list[at].is !== 'end') throw new ExprError('unexpected', list[at].text);
  return tree;
}

/** The channel mqtt('…') names, when it names one. */
export function channelOf(args: Node[]): string | null {
  const [only] = args;
  const name = args.length === 1 && only.kind === 'value' && only.value;
  return typeof name === 'string' && MQTT_CHANNEL.test(name) ? name : null;
}

export interface Hole {
  node: Node;
  decimals: number | null;
}
/** "Range {ev_range_km} km" or "{trip_km:1}": words around live holes. */
export function template(text: string): (string | Hole)[] {
  const parts: (string | Hole)[] = [];
  let at = 0;
  while (at < text.length) {
    const open = text.indexOf('{', at);
    if (open < 0) {
      parts.push(text.slice(at));
      break;
    }
    if (open > at) parts.push(text.slice(at, open));
    const close = text.indexOf('}', open);
    if (close < 0) throw new ExprError('brace');
    const inside = text.slice(open + 1, close).trim();
    const decimals = /:(\d)$/.exec(inside)?.[1];
    parts.push({
      node: parse(decimals ? inside.slice(0, -2).trim() : inside),
      decimals: decimals ? Number(decimals) : null,
    });
    at = close + 1;
  }
  return parts;
}

function childrenOf(n: Node): Node[] {
  switch (n.kind) {
    case 'unary':
      return [n.a];
    case 'binary':
      return [n.a, n.b];
    case 'choice':
      return [n.test, n.a, n.b];
    case 'call':
      return n.args;
    default:
      return [];
  }
}
/** Adds every name the formula reads. */
export function collect(n: Node, into: Set<string>): void {
  if (n.kind === 'name') into.add(n.name);
  for (const child of childrenOf(n)) collect(child, into);
}
/** Adds the Home Assistant channels it reads. */
export function collectChannels(n: Node, into: Set<string>): void {
  const channel = n.kind === 'call' && n.fn === 'mqtt' && channelOf(n.args);
  if (channel) into.add(channel);
  for (const child of childrenOf(n)) collectChannels(child, into);
}
