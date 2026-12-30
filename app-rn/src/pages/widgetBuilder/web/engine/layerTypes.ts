// Browser: the kinds of layer a widget can have, what each property holds, and what a new one starts with.
import { table, type Layer } from './types';

export interface LayerType {
  label: string;
  /** Draws the car or the road from connected readings. */
  object?: boolean;
  /** Property → its kind. geo is a plain number; num, col, txt and bool may be a formula. */
  props: Record<string, string>;
  defaults: Omit<Layer, 'type'>;
}

export const SIZES = table<[width: number, height: number]>({
  small: [272, 184],
  medium: [400, 184],
  wide: [520, 184],
});

/** What the car connects by itself. */
export const CAR_AUTO: Record<string, string> = {
  power: '=is_charging ? charge_power : power',
  soc: '=soc',
  phase: "=is_charging ? 'charging' : driving ? 'driving' : 'parked'",
  fl: '=tyre_fl',
  fr: '=tyre_fr',
  rl: '=tyre_rl',
  rr: '=tyre_rr',
};
export const ROAD_AUTO: Record<string, string> = {
  ahead: '=hazard_ahead',
  hazard: '=hazard_type',
  distance: '=hazard_m',
  severity: '=hazard_sev',
  count: '=hazard_count',
};
export const TYPES = table<LayerType | undefined>({
  ring: {
    label: 'Ring gauge',
    props: {
      cx: 'geo',
      cy: 'geo',
      r: 'geo',
      width: 'geo',
      start: 'geo',
      sweep: 'geo',
      value: 'num',
      color: 'col',
      track: 'col',
      glow: 'geo',
      motion: 'motion',
    },
    defaults: {
      cx: 80,
      cy: 92,
      r: 54,
      width: 12,
      start: 135,
      sweep: 270,
      value: '=soc / 100',
      color: 'glowAccent',
      track: 'etch',
      glow: 1,
      motion: 'liquid',
    },
  },
  bar: {
    label: 'Bar',
    props: {
      x: 'geo',
      y: 'geo',
      w: 'geo',
      h: 'geo',
      value: 'num',
      color: 'col',
      track: 'col',
      glow: 'geo',
      motion: 'motion',
    },
    defaults: {
      x: 26,
      y: 140,
      w: 220,
      h: 9,
      value: '=soc / 100',
      color: 'glowAccent',
      track: 'etch',
      glow: 0.8,
      motion: 'liquid',
    },
  },
  text: {
    label: 'Text',
    props: {
      x: 'geo',
      y: 'geo',
      text: 'txt',
      unit: 'txt',
      size: 'geo',
      weight: 'weight',
      align: 'align',
      color: 'col',
      motion: 'motion',
    },
    defaults: {
      x: 26,
      y: 100,
      text: '{soc}',
      unit: '%',
      size: 32,
      weight: 600,
      align: 'left',
      color: 'text',
      motion: 'number',
    },
  },
  spark: {
    label: 'Sparkline',
    props: {
      x: 'geo',
      y: 'geo',
      w: 'geo',
      h: 'geo',
      value: 'num',
      window: 'geo',
      color: 'col',
      fill: 'geo',
    },
    defaults: {
      x: 150,
      y: 40,
      w: 200,
      h: 70,
      value: '=speed',
      window: 60,
      color: 'glowAccent',
      fill: 0.2,
    },
  },
  capsule: {
    label: 'Glass cell',
    props: {
      x: 'geo',
      y: 'geo',
      w: 'geo',
      h: 'geo',
      level: 'num',
      limit: 'num',
      color: 'col',
      motion: 'motion',
    },
    defaults: {
      x: 26,
      y: 15,
      w: 62,
      h: 154,
      level: '=soc / 100',
      color: 'glowAccent',
      motion: 'liquid',
    },
  },
  pulse: {
    label: 'Pulse glow',
    props: { cx: 'geo', cy: 'geo', r: 'geo', period: 'geo', color: 'col' },
    defaults: {
      cx: 80,
      cy: 92,
      r: 80,
      period: 2.4,
      color: 'glowAccent',
      visible: '=is_charging',
    },
  },
  car: {
    label: 'Car & tyres',
    object: true,
    props: {
      parts: 'parts',
      x: 'geo',
      y: 'geo',
      scale: 'geo',
      power: 'num',
      soc: 'num',
      phase: 'txt',
      drive: 'enum:awd,fwd,rwd',
      fl: 'num',
      fr: 'num',
      rl: 'num',
      rr: 'num',
    },
    defaults: {
      parts: 'body,pack,motors,tyres,pressures,flow,port',
      x: 258,
      y: 6,
      scale: 1,
      drive: 'awd',
      ...CAR_AUTO,
    },
  },
  road: {
    label: 'Road & hazard',
    object: true,
    props: {
      x: 'geo',
      y: 'geo',
      scale: 'geo',
      ahead: 'bool',
      hazard: 'num',
      distance: 'num',
      severity: 'num',
      count: 'num',
      region: 'enum:eu,us,cn',
      side: 'enum:left,right',
    },
    defaults: {
      x: 0,
      y: 21,
      scale: 1,
      region: 'eu',
      side: 'left',
      ...ROAD_AUTO,
    },
  },
  shape: {
    label: 'Shape',
    props: {
      shape: 'shape',
      x: 'geo',
      y: 'geo',
      w: 'geo',
      h: 'geo',
      radius: 'geo',
      d: 'path',
      fill: 'col',
      stroke: 'col',
      strokeWidth: 'geo',
      rotate: 'num',
      motion: 'motion',
    },
    defaults: {
      shape: 'rect',
      x: 26,
      y: 30,
      w: 60,
      h: 6,
      radius: 3,
      fill: 'accent',
      strokeWidth: 2,
      motion: 'none',
    },
  },
});
/** Every kind of layer has these too. */
const COMMON: Record<string, string> = {
  visible: 'bool',
  opacity: 'num',
};
export const kindsOf = (type: LayerType): Record<string, string> => ({
  ...type.props,
  ...COMMON,
});

const CHOICES = table<string[]>({
  motion: ['none', 'number', 'liquid'],
  align: ['left', 'center', 'right'],
  shape: ['rect', 'circle', 'path'],
});
/** What a property can be when it is one of a few words. */
export const choicesOf = (kind: string): string[] | undefined =>
  kind.startsWith('enum:') ? kind.slice(5).split(',') : CHOICES[kind];

export const CAR_PARTS = [
  'body',
  'pack',
  'motors',
  'tyres',
  'pressures',
  'flow',
  'port',
];
/** The parts of the car a layer draws: all of them unless it names some. */
export function partsOf(layer: Layer): Set<string> {
  // An older file asks for the battery alone in its own way.
  const named = layer.parts ?? (layer.part === 'pack' ? 'pack' : '');
  const words =
    typeof named === 'string' ? named.split(',').map(w => w.trim()) : [];
  const parts = CAR_PARTS.filter(p => words.includes(p));
  return new Set(parts.length ? parts : CAR_PARTS);
}
