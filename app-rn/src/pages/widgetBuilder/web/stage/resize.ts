// Browser: a layer's corner handles: which one is under the finger, and the layer once it is dragged.
import { clamp } from '@lib/values';
import type { Layer } from '../engine/types';
import { TYPES } from '../engine/layerTypes';
import { PLACE } from '../propNames';

type Box = [x: number, y: number, w: number, h: number];

export interface Handle {
  box: Box;
  /** The corner that was grabbed, and the opposite one, which stays put. */
  corner: [x: number, y: number];
  fixed: [x: number, y: number];
}

/** The frame is drawn this far outside the layer. */
const APART = 2;

/**
 * The handle at a place. It reaches a finger's width outwards but only a quarter of the layer inwards, so the middle
 * of a small layer still moves it.
 */
export function handleAt(
  box: Box,
  px: number,
  py: number,
  reach: number,
): Handle | null {
  const [x, y, w, h] = box;
  const inside = [Math.min(reach, w / 4), Math.min(reach, h / 4)];
  for (const right of [false, true])
    for (const low of [false, true]) {
      const outX = right ? px - (x + w + APART) : x - APART - px;
      const outY = low ? py - (y + h + APART) : y - APART - py;
      if (
        outX <= reach &&
        outX >= -inside[0] &&
        outY <= reach &&
        outY >= -inside[1]
      )
        return {
          box,
          corner: [right ? x + w : x, low ? y + h : y],
          fixed: [right ? x : x + w, low ? y : y + h],
        };
    }
  return null;
}

const half = (v: number) => Math.round(v * 2) / 2;
const within = (key: string, v: number) =>
  clamp(v, PLACE[key][0], PLACE[key][1] as number);
const numberOf = (v: unknown, other: number) =>
  typeof v === 'number' ? v : other;

/** What changes in a layer (as it was when grabbed) once its handle is at this place. */
export function resized(
  layer: Layer,
  { box, fixed: [fx, fy] }: Handle,
  px: number,
  py: number,
): Partial<Layer> {
  const left = px < fx;
  const up = py < fy;
  const w = Math.abs(px - fx);
  const h = Math.abs(py - fy);
  if (layer.type === 'ring' || layer.type === 'pulse') {
    // The larger side sets a circle; a ring keeps its stroke.
    const edge = layer.type === 'ring' ? numberOf(layer.width, 12) / 2 : 0;
    const r = within('r', Math.round(Math.max(w, h) / 2 - edge));
    const out = r + edge;
    return {
      r,
      cx: half(fx + (left ? -out : out)),
      cy: half(fy + (up ? -out : out)),
    };
  }
  const isText = layer.type === 'text';
  if (isText || TYPES[layer.type]?.object) {
    // Words and objects keep their shape: another size about the fixed corner.
    const by = Math.max(w / Math.max(1, box[2]), h / Math.max(1, box[3]));
    const was = isText
      ? numberOf(layer.size, 24)
      : numberOf(layer.scale, 0) > 0
      ? (layer.scale as number)
      : 1;
    const step = PLACE.scale[2];
    const now = isText
      ? within('size', Math.round(was * by))
      : +within('scale', Math.round((was * by) / step) * step).toFixed(2);
    const x = numberOf(layer.x, isText ? 26 : 0);
    const y = numberOf(layer.y, isText ? 100 : 0);
    return {
      [isText ? 'size' : 'scale']: now,
      x: half(fx + ((x - fx) * now) / was),
      y: half(fy + ((y - fy) * now) / was),
    };
  }
  const width = Math.max(PLACE.w[0], half(w));
  const height = Math.max(PLACE.h[0], half(h));
  return {
    w: width,
    h: height,
    x: half(left ? fx - width : fx),
    y: half(up ? fy - height : fy),
  };
}
