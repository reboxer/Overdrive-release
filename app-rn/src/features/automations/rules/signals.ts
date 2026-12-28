// Shared: signals and variables as a rule names them.
//   an address:   speed:units=kmph        variable:name=Parking_Mode
//   a reference:  ${signal:speed:units=kmph}        ${var:Parking_Mode}
import type { FieldSpec, StepOption, Value } from '@api/endpoints/automation';

/** Names older rules use. */
const OLD_NAMES: Record<string, string> = {
  speedKmph: 'speed:units=kmph',
  speedMph: 'speed:units=mph',
  turnLeft: 'turnSignal:side=left',
  turnRight: 'turnSignal:side=right',
  lowBeam: 'lights:area=lowBeam',
  highBeam: 'lights:area=highBeam',
  hazard: 'lights:area=hazard',
  drl: 'lights:area=drl',
};

interface Address {
  signal: string;
  attrs: Record<string, Value>;
}

function inside(text: Value, kind: 'signal' | 'var'): string | null {
  const s = typeof text === 'string' ? text.trim() : '';
  return s.startsWith(`\${${kind}:`) && s.endsWith('}')
    ? s.slice(kind.length + 3, -1).trim()
    : null;
}

/** The address, out of its ${signal:…} if it is in one. */
const bare = (text: Value) =>
  inside(text, 'signal') ?? (typeof text === 'string' ? text.trim() : '');

export function readAddress(text: Value): Address {
  const s = bare(text);
  const colon = s.indexOf(':');
  if (colon < 0) return { signal: s, attrs: {} };
  const signal = s.slice(0, colon).trim();
  const rest = s.slice(colon + 1);
  // A variable's name may hold commas.
  if (signal === 'variable' && rest.startsWith('name='))
    return { signal, attrs: { name: rest.slice(5).trim() } };
  const attrs: Address['attrs'] = {};
  for (const pair of rest.split(',')) {
    const eq = pair.indexOf('=');
    if (eq > 0) attrs[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return { signal, attrs };
}

/** `fields`: the signal's own, in the car's order. */
export function writeAddress(
  { signal, attrs }: Address,
  fields: FieldSpec[] = [],
): string {
  const parts = fields
    .filter(f => attrs[f.id] !== undefined && attrs[f.id] !== '')
    .map(f => `${f.id}=${attrs[f.id]}`);
  return signal + (parts.length ? `:${parts.join(',')}` : '');
}

/** A signal just picked: its fields start at their first option. */
export function newAddress(signal: string, fields: FieldSpec[] = []): string {
  const attrs: Address['attrs'] = {};
  for (const f of fields) if (f.options?.length) attrs[f.id] = f.options[0].id;
  return writeAddress({ signal, attrs }, fields);
}

type Source =
  | { kind: 'value' }
  | { kind: 'var'; name: string }
  | { kind: 'signal'; address: string };

/** What a value comes from. */
export function sourceOf(value: Value): Source {
  const name = inside(value, 'var');
  if (name !== null) return { kind: 'var', name };
  const address = inside(value, 'signal');
  return address !== null ? { kind: 'signal', address } : { kind: 'value' };
}

export const fromVariable = (name: string) => `\${var:${name}}`;
export const fromSignal = (address: string) => `\${signal:${address}}`;

/** The signal an address names, among the car's conditions. */
export function signalOption(
  address: Value,
  signals: StepOption[],
): StepOption | undefined {
  const { signal } = readAddress(address);
  const now = OLD_NAMES[signal]?.split(':')[0] ?? signal;
  return signals.find(o => o.id === now);
}

/** Its possible values, when they are a list. */
export function signalValues(address: Value, signals: StepOption[]) {
  const value = signalOption(address, signals)?.value;
  return value?.type === 'enum' && value.options?.length
    ? value.options
    : undefined;
}

export const isText = (address: Value, signals: StepOption[]) =>
  readAddress(address).signal === 'variable' ||
  signalOption(address, signals)?.value?.type === 'string';

/** Undefined when this car hasn't reported it. */
export function liveValue(address: Value, now: Record<string, Value>): Value {
  const s = OLD_NAMES[bare(address)] ?? bare(address);
  if (s in now) return now[s];
  const colon = s.indexOf(':');
  if (colon < 0) return undefined;
  const attrs = s
    .slice(colon + 1)
    .split(',')
    .map(a => a.trim())
    .filter(Boolean)
    .sort();
  return now[`${s.slice(0, colon)}:${attrs.join(',')}`];
}
