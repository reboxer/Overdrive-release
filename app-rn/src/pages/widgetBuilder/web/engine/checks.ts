// Browser: what the car refuses in a widget file (CustomDoc), so it can be said before saving.
import { finite } from '@lib/values';
import { COLOURS, parseColour } from './colour';
import { CAR_PARTS, choicesOf, kindsOf, SIZES, TYPES } from './layerTypes';
import type { Layer, WidgetDoc } from './types';
import { MAX_LAYERS } from './widget';

export const MAX_NAME = 60;
export const MAX_ABOUT = 500;
export const MAX_BYTES = 16384;
export const MAX_TEXT = 400;
export const MAX_OBJECTS = 4;
const MAX_PATH = 4000;

/** The page has words for each `code` (cap_*) and, for one property, `why` (why_*). */
export interface Problem {
  code: string;
  n?: number;
  layer?: number;
  key?: string;
  why?: string;
}

/** A copy that is safe to store or share: without tap actions, which this format doesn't have. */
export function cleanDoc(doc: WidgetDoc): WidgetDoc {
  const out = JSON.parse(JSON.stringify(doc ?? {}));
  delete out.tap;
  if (Array.isArray(out.layers))
    for (const l of out.layers) if (l && typeof l === 'object') delete l.tap;
  return { ...out, format: 1 };
}

/** The file's size as the car measures it: it writes every "/" as "\/". */
export const carBytes = (doc: WidgetDoc): number =>
  new TextEncoder().encode(JSON.stringify(cleanDoc(doc)).replace(/\//g, '\\/'))
    .length;

const UNSEEN = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;
/** The test the car and the community share: look-alike letters and hidden marks don't get past it. */
export function hasLink(v: unknown): boolean {
  if (typeof v !== 'string') return false;
  const plain = v.normalize('NFKC').replace(UNSEEN, '').toLowerCase();
  return ['://', 'www.', 'javascript:'].some(x => plain.includes(x));
}
const linkAnywhere = (v: unknown): boolean =>
  v && typeof v === 'object' ? Object.values(v).some(linkAnywhere) : hasLink(v);

const PHASES = ['driving', 'charging', 'parked'];
const PATH = /^[MLHVCSQTAZ\d.,+\-E\s]*$/i;

const oneOf = (options: string[]) => (raw: unknown) =>
  typeof raw === 'string' && options.includes(raw.trim().toLowerCase());
const isFormula = (raw: unknown) =>
  typeof raw === 'string' && raw.startsWith('=');
const isValue = (raw: unknown) =>
  typeof raw === 'boolean' || finite(raw) || isFormula(raw);

/** By kind of property: what it takes, and the word for why something else is wrong. */
const TAKES: Record<string, [(raw: unknown) => boolean, string]> = {
  geo: [finite, 'number'],
  weight: [finite, 'weight'],
  num: [isValue, 'value'],
  bool: [isValue, 'bool'],
  col: [
    raw =>
      isFormula(raw) ||
      (typeof raw === 'string' &&
        (raw === 'none' || raw in COLOURS.night || parseColour(raw) !== null)),
    'colour',
  ],
  txt: [raw => isValue(raw) || typeof raw === 'string', 'text'],
  phase: [raw => isFormula(raw) || oneOf(PHASES)(raw), 'phase'],
  parts: [
    raw =>
      typeof raw === 'string' &&
      raw.split(',').some(p => CAR_PARTS.includes(p.trim())),
    'parts',
  ],
  path: [
    raw => typeof raw === 'string' && raw.length <= MAX_PATH && PATH.test(raw),
    'path',
  ],
};

function whyNot(kind: string, raw: unknown): string | null {
  if (raw == null) return null;
  if (hasLink(raw)) return 'link';
  const choices = choicesOf(kind);
  const [takes, why] = choices ? [oneOf(choices), 'choice'] : TAKES[kind];
  if (!takes(raw)) return why;
  return kind === 'txt' && !isValue(raw) && String(raw).length > MAX_TEXT
    ? 'text_long'
    : null;
}
function whyNotName(name: unknown): string | null {
  if (name == null) return null;
  if (typeof name !== 'string') return 'text';
  if (hasLink(name)) return 'link';
  return name.trim().length > MAX_NAME ? 'layer_name' : null;
}

function layerProblems(l: Layer, layer: number): Problem[] {
  if (!l || typeof l !== 'object' || Array.isArray(l))
    return [{ code: 'layer_obj', layer }];
  const type = typeOf(l);
  // A kind the car doesn't know is skipped, not refused.
  if (!type) return [];
  const reasons = Object.entries(kindsOf(type)).map(([key, kind]) => [
    key,
    whyNot(l.type === 'car' && key === 'phase' ? 'phase' : kind, l[key]),
  ]);
  return [['name', whyNotName(l.name)], ...reasons].flatMap(([key, why]) =>
    key && why ? [{ code: 'prop', layer, key, why }] : [],
  );
}
const typeOf = (l: Layer) =>
  typeof l?.type === 'string' ? TYPES[l.type] : undefined;

export function docProblems(doc: WidgetDoc): Problem[] {
  if (!doc || typeof doc !== 'object') return [{ code: 'format' }];
  const { name, about, size } = doc;
  const out: Problem[] = [];
  const when = (wrong: boolean, code: string, n?: number) => {
    if (wrong) out.push({ code, n });
  };
  const isText = (v: unknown) => v == null || typeof v === 'string';
  const long = (v: unknown, most: number) =>
    typeof v === 'string' && v.trim().length > most;
  when(!isText(name), 'name_type');
  when(long(name, MAX_NAME), 'name', MAX_NAME);
  when(size != null && !oneOf(Object.keys(SIZES))(size), 'size');
  when(!isText(about), 'about_type');
  when(long(about, MAX_ABOUT), 'about', MAX_ABOUT);
  when(hasLink(name) || hasLink(about), 'link');
  if (doc.layers != null && !Array.isArray(doc.layers))
    return [...out, { code: 'format' }];
  const layers = doc.layers ?? [];
  when(layers.length > MAX_LAYERS, 'layers', MAX_LAYERS);
  out.push(...layers.flatMap(layerProblems));
  const known = layers.flatMap(l => typeOf(l) ?? []);
  when(!known.length, 'empty');
  when(
    known.filter(t => t.object).length > MAX_OBJECTS,
    'objects',
    MAX_OBJECTS,
  );
  // Or anywhere else in the file, in properties nobody knows too.
  const told = out.some(p => p.code === 'link' || p.why === 'link');
  when(!told && linkAnywhere(cleanDoc(doc)), 'link');
  when(carBytes(doc) > MAX_BYTES, 'bytes', Math.round(MAX_BYTES / 1024));
  return out;
}
