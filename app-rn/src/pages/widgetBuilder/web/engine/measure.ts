// Browser: how wide text comes out, without drawing it.
import medium from '@assets/fonts/barlow-500.ttf?url';
import semibold from '@assets/fonts/barlow-600.ttf?url';
import bold from '@assets/fonts/barlow-700.ttf?url';
import { table } from './types';

export const FONT =
  "Barlow, Roboto, 'Segoe UI', system-ui, -apple-system, sans-serif";

/** The weights the car has of it. */
export const glassWeight = (v: number) =>
  v >= 700 ? 700 : v >= 600 ? 600 : 500;

/** The car's own faces, with digits of one width; false when they can't be had. */
export async function loadFaces(): Promise<boolean> {
  try {
    const faces = await Promise.all(
      Object.entries({ 500: medium, 600: semibold, 700: bold }).map(
        ([weight, file]) =>
          new FontFace('Barlow', `url(${file})`, {
            weight,
            featureSettings: '"tnum"',
          }).load(),
      ),
    );
    faces.forEach(face => document.fonts.add(face));
    return true;
  } catch {
    return false;
  }
}

const ruler = document.createElement('canvas').getContext('2d');

export function textWidth(text: string, weight: number, size: number): number {
  if (!ruler) return 0;
  ruler.font = `${glassWeight(weight)} ${size}px ${FONT}`;
  return ruler.measureText(text).width;
}

/** A unit after a number: smaller, and a little apart. */
export const UNIT_SIZE = 0.5;
export const UNIT_GAP = 0.08;
/** How much of a line's width lies before its place. */
export const BEFORE = table<number>({ left: 0, center: 0.5, right: 1 });
