// Browser: what a widget can start from (the ready-made files) and the layers that can be added to it.
import { say, sayOr } from './text';
import type { Layer, WidgetDoc } from './engine/types';
import { parse } from './engine/parse';
import { SIZES, TYPES } from './engine/layerTypes';
import { Widget } from './engine/widget';
import { docProblems } from './engine/checks';
import batteryPack from './templates/battery-pack.json';
import batteryRebuilt from './templates/battery-rebuilt.json';
import chargeRing from './templates/charge-ring.json';
import efficiency from './templates/efficiency.json';
import hazardAhead from './templates/hazard-ahead.json';
import speedPower from './templates/speed-power.json';
import tyresRegen from './templates/tyres-regen.json';

export const FIRST = 'charge-ring';
const FILES: Record<string, WidgetDoc> = {
  [FIRST]: chargeRing,
  'tyres-regen': tyresRegen,
  'hazard-ahead': hazardAhead,
  'battery-pack': batteryPack,
  'speed-power': speedPower,
  efficiency,
  'battery-rebuilt': batteryRebuilt,
};

export const typeLabel = (type: unknown) =>
  sayOr(`type.${type}`, TYPES[String(type)]?.label ?? String(type));
export const sizeLabel = (size?: string) => say(`size_${sizeOf(size)}`);
export const sizeOf = (size?: string) => (size && SIZES[size] ? size : 'small');

/** A word of a ready-made widget in the page's language: 'Charge soon' is tpl_word.charge_soon. Spaces, % and · at
 * its edges stay; words without a translation ('DC', 'kW') too. */
function word(group: string, text: string): string {
  const [, before, name, after] = /^([\s%·]*)(.*?)([\s·]*)$/.exec(text) ?? [];
  const key = name
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return key ? before + sayOr(`${group}.${key}`, name) + after : text;
}

function shownWords(text: string): string {
  if (!text.startsWith('=')) {
    const out = text.includes('{') ? text : word('tpl_word', text);
    // A brace would turn the words into a reading.
    return out.includes('{') ? text : out;
  }
  const out = text.replace(/'([^']*)'/g, (quoted, inner) => {
    const w = word('tpl_word', inner);
    if (!w.includes("'")) return `'${w}'`;
    return w.includes('"') ? quoted : `"${w}"`;
  });
  try {
    parse(out.slice(1));
    return out;
  } catch {
    return text;
  }
}

interface Template {
  id: string;
  doc: WidgetDoc;
}

function translated(id: string, file: WidgetDoc): WidgetDoc {
  const doc: WidgetDoc = {
    ...file,
    name: sayOr(`tpl.${id}`, file.name ?? ''),
    about: sayOr(`tpl.${id}_about`, file.about ?? ''),
    layers: file.layers.map(l => ({
      ...l,
      ...(l.name && { name: word('tpl_layer', l.name) }),
      ...(l.type === 'text' &&
        typeof l.text === 'string' && { text: shownWords(l.text) }),
    })),
  };
  return docProblems(doc).length ? file : doc;
}

const blank = (): WidgetDoc => ({
  format: 1,
  name: say('blank_name'),
  size: 'small',
  about: '',
  layers: [
    {
      type: 'text',
      name: say('blank_layer_title'),
      x: 26,
      y: 62,
      size: 15,
      weight: 500,
      text: say('blank_title'),
      color: 'text2',
    },
    {
      type: 'text',
      name: say('blank_layer_value'),
      x: 26,
      y: 110,
      size: 38,
      weight: 600,
      text: '{soc}',
      unit: '%',
      color: 'text',
      motion: 'number',
    },
  ],
});

export const templates = (): Template[] => [
  ...Object.entries(FILES).map(([id, file]) => ({
    id,
    doc: translated(id, file),
  })),
  { id: 'blank', doc: blank() },
];

export interface LibraryItem {
  /** Its name is widgetBuilder.<id>, and <id>_desc says what it is. */
  id: string;
  icon: string;
  type: string;
  props?: Omit<Layer, 'type'>;
}
export const LIBRARY: { id: string; items: LibraryItem[] }[] = [
  {
    id: 'lib_car',
    items: [
      { id: 'lib_car_whole', icon: 'car', type: 'car' },
      {
        id: 'lib_car_nopack',
        icon: 'car',
        type: 'car',
        props: { parts: 'body,motors,tyres,pressures,flow' },
      },
      {
        id: 'lib_car_pack',
        icon: 'pack',
        type: 'car',
        props: { parts: 'pack', scale: 2.2 },
      },
      {
        id: 'lib_car_tyres',
        icon: 'tyres',
        type: 'car',
        props: { parts: 'tyres,pressures' },
      },
    ],
  },
  {
    id: 'lib_road',
    items: [{ id: 'lib_road_sign', icon: 'road', type: 'road' }],
  },
  {
    id: 'lib_gauges',
    items: [
      { id: 'lib_ring', icon: 'ring', type: 'ring' },
      { id: 'lib_bar', icon: 'bar', type: 'bar' },
      { id: 'lib_cell', icon: 'capsule', type: 'capsule' },
    ],
  },
  {
    id: 'lib_text',
    items: [
      {
        id: 'lib_reading',
        icon: 'reading',
        type: 'text',
        props: { size: 34 },
      },
      {
        id: 'lib_words',
        icon: 'text',
        type: 'text',
        props: {
          y: 60,
          size: 15,
          weight: 500,
          color: 'text2',
          unit: undefined,
          motion: undefined,
        },
      },
    ],
  },
  {
    id: 'lib_charts',
    items: [{ id: 'lib_trace', icon: 'spark', type: 'spark' }],
  },
  {
    id: 'lib_effects',
    items: [{ id: 'lib_glow', icon: 'pulse', type: 'pulse' }],
  },
  {
    id: 'lib_shapes',
    items: [{ id: 'lib_shape', icon: 'shape', type: 'shape' }],
  },
];

/** Those named after what they show; the others after their kind. */
const OWN_NAME = [
  'lib_car_pack',
  'lib_car_tyres',
  'lib_reading',
  'lib_words',
  'lib_trace',
  'lib_glow',
];

/** The car and the road start where they fit on this glass. */
function placed(layer: Layer, size?: string): Layer {
  const w = new Widget({ size, layers: [layer] });
  const [x, y, width, height] = w.bounds(w.layers[0]);
  const place = { ...layer };
  if (x + width > w.w) place.x = Math.max(0, Math.round(w.w - width - 12));
  if (y + height > w.h) place.y = Math.max(0, Math.round((w.h - height) / 2));
  if (layer.parts === 'pack')
    place.x = Math.max(0, Math.round((w.w - width) / 2));
  return place;
}

export function newLayer(item: LibraryItem, size?: string): Layer {
  const type = TYPES[item.type];
  const layer: Layer = {
    type: item.type,
    name: OWN_NAME.includes(item.id) ? say(item.id) : typeLabel(item.type),
    ...type?.defaults,
    ...(item.id === 'lib_words' && { text: say('lib_words_default') }),
    ...item.props,
  };
  return type?.object ? placed(layer, size) : layer;
}
