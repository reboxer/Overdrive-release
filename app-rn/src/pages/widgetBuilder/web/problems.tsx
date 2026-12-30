// Browser: what is wrong with a widget file, in plain words.
import React from 'react';
import i18n from '@i18n';
import type { BuilderState } from './builderStore';
import type { WidgetDoc } from './engine/types';
import { ExprError, collect, parse } from './engine/parse';
import type { BuiltLayer } from './engine/layer';
import { MAX_NAME, MAX_TEXT, cleanDoc, docProblems } from './engine/checks';
import { isFormula } from './formula';
import { propLabel } from './propNames';
import { isUnknown, signalLabel } from './signals';
import { useBuilder } from './builderStore';
import { Code, labelled, rich, say } from './text';

const FIXED_WORDS: Record<string, string> = {
  end: 'err_end',
  unclosed: 'err_quote',
  number: 'err_number',
  brace: 'err_brace',
  deep: 'err_deep',
};

export function errorWords(e: unknown): React.ReactNode {
  if (!(e instanceof ExprError)) return String(e);
  const { code, arg } = e;
  const tok = <Code>{String(arg)}</Code>;
  if (FIXED_WORDS[code]) return say(FIXED_WORDS[code]);
  switch (code) {
    case 'unexpected':
      return /^[a-z0-9_.]+$/i.test(String(arg))
        ? rich('err_missing_op', { tok })
        : rich('err_unexpected', { tok });
    case 'expect':
      if (arg === ')') return say('err_bracket');
      if (arg === ':') return say('err_colon');
      return rich('err_expect', { tok });
    case 'fn':
      return rich('err_fn', { name: tok });
    case 'arity': {
      const [name, min, max] = arg as [string, number, number];
      const fn = <Code>{`${name}()`}</Code>;
      return min === max
        ? rich('err_arity', { fn, n: min })
        : rich('err_arity_range', { fn, min, max });
    }
    case 'colour':
      return rich('err_colour', { c: tok });
    case 'char':
      return rich('err_char', { c: tok });
    case 'long':
      return say('err_long', { n: Number(arg) });
    case 'mqtt':
      return rich('err_mqtt', { example: <Code>{"mqtt('garage')"}</Code> });
    default:
      return e.message;
  }
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[b.length];
}

/** A name the car doesn't have: two readings run together, a typo, or simply unknown. */
export function unknownWords(id: string): React.ReactNode {
  const keys = useBuilder
    .getState()
    .signals.map(s => s.key)
    .sort((a, b) => b.length - a.length);
  const joined: string[] = [];
  let rest = id;
  while (rest) {
    const key = keys.find(k => rest.startsWith(k));
    if (!key) break;
    joined.push(key);
    rest = rest.slice(key.length);
  }
  if (!rest && joined.length > 1)
    return rich('unknown_joined', {
      a: signalLabel(joined[0]),
      b: signalLabel(joined[1]),
      example: <Code>{`${joined[0]} / 100`}</Code>,
    });
  const [near] = keys
    .map(key => ({ key, d: distance(id, key) }))
    .filter(x => x.d < 4)
    .sort((a, b) => a.d - b.d);
  return near
    ? rich('unknown_typo', {
        id,
        label: signalLabel(near.key),
        key: <Code>{near.key}</Code>,
      })
    : say('unknown_plain', { id });
}

/** Why a property's formula can't work, or null. */
export function formulaProblem(
  layer: BuiltLayer | undefined,
  key: string,
): React.ReactNode {
  const v = layer?.src[key];
  if (layer?.errors[key]) return errorWords(layer.errors[key]);
  if (!isFormula(v)) return null;
  const names = new Set<string>();
  try {
    collect(parse(v.slice(1)), names);
  } catch (e) {
    return errorWords(e);
  }
  const unknown = [...names].find(isUnknown);
  return unknown ? unknownWords(unknown) : null;
}

/** Everything the car would refuse. A kind of layer it doesn't know is skipped, not refused. */
export function blockers({
  doc,
  widget,
}: Pick<BuilderState, 'doc' | 'widget'>): React.ReactNode[] {
  const at = (i: number, key: string) => {
    const layer = layerName(doc, i);
    const what = key === 'name' ? say('layer_name') : propLabel(key);
    return `${layer} ${i18n.dir() === 'rtl' ? '←' : '→'} ${what}`;
  };
  return [
    ...widget.layers.flatMap((l, i) =>
      Object.entries(l.errors).map(([key, e]) =>
        labelled(at(i, key), errorWords(e)),
      ),
    ),
    ...docProblems(cleanDoc(doc)).map(p =>
      p.code === 'prop'
        ? labelled(
            at(p.layer ?? 0, p.key ?? ''),
            say(`why_${p.why}`, {
              n: p.why === 'text_long' ? MAX_TEXT : MAX_NAME,
            }),
          )
        : say(`cap_${p.code}`, { n: p.n ?? (p.layer ?? 0) + 1 }),
    ),
  ];
}

const layerName = (doc: WidgetDoc, i: number) => {
  const name = doc.layers[i]?.name;
  return (
    (typeof name === 'string' && name.trim()) || say('layer_n', { n: i + 1 })
  );
};
