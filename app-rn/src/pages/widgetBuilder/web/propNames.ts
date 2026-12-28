// Browser: what a layer's properties are called, and the range each number has.
import { say, sayOr } from './text';

/** [least, most ('W' / 'H': the glass's own size), step] */
type Range = [number, number | 'W' | 'H', number];
export const PLACE: Record<string, Range> = {
  x: [0, 'W', 0.5],
  y: [0, 'H', 0.5],
  w: [4, 'W', 1],
  h: [2, 'H', 1],
  cx: [0, 'W', 0.5],
  cy: [0, 'H', 0.5],
  r: [4, 120, 1],
  width: [1, 40, 0.5],
  start: [-360, 360, 1],
  sweep: [10, 360, 1],
  size: [9, 80, 1],
  glow: [0, 1, 0.05],
  window: [10, 300, 5],
  fill: [0, 0.6, 0.02],
  radius: [0, 40, 0.5],
  strokeWidth: [0, 12, 0.5],
  period: [0.6, 6, 0.1],
  scale: [0.4, 3, 0.02],
};
const TYRE: [number, number, number] = [1.2, 3.6, 0.05];
/** Values that could be a formula and don't go from 0 to 1. */
export const VALUES: Record<string, [number, number, number]> = {
  rotate: [-180, 180, 1],
  power: [-100, 250, 1],
  soc: [0, 100, 1],
  fl: TYRE,
  fr: TYRE,
  rl: TYRE,
  rr: TYRE,
  hazard: [0, 3, 1],
  distance: [0, 800, 5],
  severity: [1, 3, 1],
  count: [1, 4, 1],
};

const OTHER: Record<string, string> = {
  motion: 'h_motion',
  parts: 'parts',
  drive: 'motors',
  region: 'sign_style',
  side: 'traffic_side',
  weight: 'style.weight',
  align: 'style.align',
  shape: 'style.shape',
  d: 'style.path',
};
export const propLabel = (key: string): string =>
  OTHER[key]
    ? say(OTHER[key])
    : sayOr(`${PLACE[key] ? 'geo' : 'prop'}.${key}`, key);
