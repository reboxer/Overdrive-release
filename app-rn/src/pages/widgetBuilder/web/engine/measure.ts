// Browser: how wide text comes out, without drawing it.
import { table } from './types';

export const FONT =
  "Barlow, Roboto, 'Segoe UI', system-ui, -apple-system, sans-serif";

const ruler = document.createElement('canvas').getContext('2d');

export function textWidth(text: string, weight: number, size: number): number {
  if (!ruler) return 0;
  ruler.font = `${weight} ${size}px ${FONT}`;
  return ruler.measureText(text).width;
}

/** A unit after a number: smaller, and a little apart. */
export const UNIT_SIZE = 0.5;
export const UNIT_GAP = 0.08;
/** How much of a line's width lies before its place. */
export const BEFORE = table<number>({ left: 0, center: 0.5, right: 1 });
