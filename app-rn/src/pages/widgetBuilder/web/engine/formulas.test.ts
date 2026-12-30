import { evaluate } from './evaluate';
import { ExprError, parse, template } from './parse';
import type { Lookup } from './types';

const readings: Record<string, unknown> = {
  soc: 72.4,
  power: -12,
  is_charging: false,
  'mqtt:garage': ' 12.50 ',
};
const lookup: Lookup = name => readings[name] ?? null;
const run = (formula: string, mark?: string) =>
  evaluate(parse(formula), lookup, mark);
const refused = (formula: string) => {
  try {
    parse(formula);
  } catch (e) {
    return (e as ExprError).code;
  }
  return null;
};

// The car reads the same files: what it takes, and what it makes of it, must stay the same here.
test('formulas come to what the car makes of them', () => {
  expect(run('1 + 2 * 3 - 4')).toBe(3);
  expect(run('is_charging ? 1 : power < 0 ? 2 : 3')).toBe(2);
  expect(run("fmt(soc) + ' %'")).toBe('72 %');
  expect(run('fmt(soc, 1)', ',')).toBe('72,4');
  expect(run("mqtt('garage') / 2")).toBe(6.25);
  expect(run('ramp(soc, 0, 10, 100, 20)')).toBeCloseTo(17.24);
  expect(run('ramp(5, 0, #FF0000, 10, #00FF00)')).toEqual({ col: 0xffffff00 });
});

test('an unknown reading, or no answer, stays unknown', () => {
  for (const f of ['nothing + 1', '1 / 0', 'sqrt(-1)', 'pow(10, 10)'])
    expect(run(f)).toBeNull();
  expect(run('ifknown(nothing, 5)')).toBe(5);
  expect(run('fmt(nothing)')).toBe('–');
});

test('what the car refuses is refused', () => {
  expect(refused('(1 + 2')).toBe('expect');
  expect(refused("'open")).toBe('unclosed');
  expect(refused('1e5')).toBe('unexpected');
  expect(refused('a.b')).toBe('number');
  expect(refused('constructor(1)')).toBe('fn');
  expect(refused('clamp(1, 2)')).toBe('arity');
  expect(refused("mqtt('two words')")).toBe('mqtt');
  expect(refused(`${'('.repeat(64)}1${')'.repeat(64)}`)).toBe('deep');
});

test('words with holes', () => {
  expect(template('Range {soc:1} km')).toEqual([
    'Range ',
    { node: { kind: 'name', name: 'soc' }, decimals: 1 },
    ' km',
  ]);
});
