// Browser: the car's readings: their names, units and values as the page words them.
import type { Signal } from './customWidgets';
import { useBuilder } from './builderStore';
import type { Readings, Shown } from './engine/types';
import { COLOURS } from './engine/colour';
import { num, shown, tyreText } from './engine/values';
import { parse } from './engine/parse';
import { evaluate } from './engine/evaluate';
import { BUILTINS, Widget } from './engine/widget';
import { decimalMark, say, sayOr } from './text';

const { getState: get } = useBuilder;

const GROUPS = [
  'Battery',
  'Charging',
  'Driving',
  'Trip',
  'Tyres',
  'RoadSense',
  'Body',
];

export const signalOf = (key: string): Signal | undefined =>
  get().signals.find(s => s.key === key);
export const optionsOf = (s?: Signal) =>
  s?.type === 'enum' ? s.options ?? [] : [];
export const isNumeric = (key: string) => {
  const s = signalOf(key);
  return !!s && s.type !== 'bool' && s.type !== 'enum';
};

export const signalLabel = (key: string) =>
  sayOr(`sig.${key}`, signalOf(key)?.label ?? key);
export const optionLabel = (key: string, value: unknown) =>
  sayOr(
    `opt.${key}_${value}`,
    optionsOf(signalOf(key)).find(o => o[0] === value)?.[1] ?? String(value),
  );
const unitOf = (key: string) => signalOf(key)?.unit ?? '';

/** The readings the widget draws now. */
export function readings(s = get()): Readings {
  if (s.live) return s.values;
  return Object.fromEntries(
    Object.entries(s.data).map(([k, v]) => [
      k,
      s.missing.includes(k) ? null : v,
    ]),
  );
}

/** A unit as shown: a cost carries the currency the car reports. */
function unitLabel(unit: string): string {
  if (unit === 'rpm') return say('unit_rpm');
  if (unit !== 'currency') return unit;
  const c = readings().currency;
  return typeof c === 'string' && c ? c : say('currency_word');
}
export const signalUnit = (key: string) => unitLabel(unitOf(key));

export const shownNumber = (text: string) => shown(text, decimalMark());
export const howShown = (): Required<Shown> => ({
  mark: decimalMark(),
  unitLabel,
});

/** How the car's own units show a reading: the function that converts it, its unit and usual decimals. */
interface Conversion {
  fn?: 'tyre' | 'dist' | 'consumption' | 'height' | 'near';
  unit: string;
  decimals: number;
}
export function conversionOf(key: string): Conversion | null {
  switch (unitOf(key)) {
    case 'currency':
      return { unit: 'currency', decimals: 2 };
    case 'bar':
      return { fn: 'tyre', unit: 'tyre_unit', decimals: 0 };
    case 'km':
      return { fn: 'dist', unit: 'dist_unit', decimals: 1 };
    case 'km/h':
      return { fn: 'dist', unit: 'speed_unit', decimals: 0 };
    case 'Wh/km':
      return { fn: 'consumption', unit: 'consumption_unit', decimals: 1 };
    case 'm':
      return /altitude|height/.test(key)
        ? { fn: 'height', unit: 'height_unit', decimals: 0 }
        : { fn: 'near', unit: 'near_unit', decimals: 0 };
    default:
      return null;
  }
}

const converted = (fn: string, value: number) =>
  num(
    evaluate(parse(`${fn}(v)`), id =>
      id === 'v' ? value : get().widget.lookup(id),
    ),
  );
const wordOf = (name: string) => String(get().widget.lookup(name) ?? '');

/** A reading as this widget would show it, in the units being tried. */
export function sampleText(
  key: string,
  value: number,
  decimals: number,
): string {
  const c = conversionOf(key);
  const v = c?.fn ? converted(c.fn, value) : value;
  const unit = c?.fn ? wordOf(c.unit) : signalUnit(key);
  const text = v === null ? '–' : shownNumber(v.toFixed(decimals));
  return unit ? `${text} ${unit}` : text;
}

/** Written as finely as the reading's own step. */
function stepText(s: Signal, value: number): string {
  const step = s.step || 1;
  const decimals = step >= 1 ? 0 : step < 0.1 ? 2 : 1;
  return shownNumber(String(Number(value.toFixed(decimals))));
}

export interface ReadingText {
  value: string;
  unit: string;
}
/** A made-up reading, in the unit it is sent in; null when there is none. */
export function plainText(s: Signal, v: unknown): ReadingText | null {
  if (v === null || v === undefined) return null;
  if (s.type === 'bool' || typeof v === 'boolean')
    return { value: say(v ? 'yes' : 'no'), unit: '' };
  if (optionsOf(s).length) return { value: optionLabel(s.key, v), unit: '' };
  const x = num(v);
  return x === null
    ? null
    : { value: stepText(s, x), unit: unitLabel(s.unit ?? '') };
}
/** The car's reading, in the car's units. */
export function liveText(s: Signal, v: unknown): ReadingText | null {
  const plain = plainText(s, v);
  const c = conversionOf(s.key);
  const x = num(v);
  if (!plain || !c || x === null || typeof v === 'boolean') return plain;
  if (!c.fn)
    return { value: shownNumber(x.toFixed(c.decimals)), unit: plain.unit };
  const unit = wordOf(c.unit);
  if (c.fn === 'tyre')
    return { value: tyreText(x, wordOf('tyre_unit'), decimalMark()), unit };
  const y = converted(c.fn, x);
  return y === null ? null : { value: stepText(s, y), unit };
}

export const hazardName = (kind: number | null) =>
  optionLabel('hazard_type', kind === 0 || kind === 1 || kind === 3 ? kind : 2);
export const tyreUnit = () => wordOf('tyre_unit') || 'psi';

/** Neither a reading the car has nor one of the language's own words. */
export const isUnknown = (name: string) =>
  !signalOf(name) && !(name in COLOURS.night) && !BUILTINS.has(name);
/** What a widget reads: the car's readings, and names nobody publishes. */
export const usedSignals = (w: Widget) =>
  w.names().filter(k => signalOf(k) || isUnknown(k));

/** For a SelectField: every reading that passes, under its group. */
export function signalOptions(passes: (key: string) => boolean = () => true) {
  const rank = (s: Signal) => {
    const i = GROUPS.indexOf(s.group ?? '');
    return i < 0 ? GROUPS.length : i;
  };
  return get()
    .signals.filter(s => passes(s.key))
    .sort((a, b) => rank(a) - rank(b))
    .map(s => ({
      value: s.key,
      label: signalLabel(s.key) + (s.unit ? ` (${unitLabel(s.unit)})` : ''),
      group: sayOr(`group.${s.group ?? 'Other'}`, s.group ?? 'Other'),
    }));
}
export const channelOptions = (
  valueOf: (channel: string) => string,
  /** Listed even when the car hasn't heard it. */
  keep?: string | null,
) => {
  const list: { channel: string; value: unknown }[] = [...get().channels];
  if (keep && !list.some(c => c.channel === keep))
    list.unshift({ channel: keep, value: null });
  return list.map(c => ({
    value: valueOf(c.channel),
    label: c.channel + (c.value === null ? '' : ` · ${c.value}`),
    group: say('mqtt_group'),
  }));
};
