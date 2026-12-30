// Browser: colours as ARGB numbers, mixed the way the car mixes them (GlassColor), and the ones a file can name.
import { clamp } from '@lib/values';
import { table, type Look } from './types';

const RED = 16;
const GREEN = 8;
const BLUE = 0;
const channel = (c: number, shift: number) => (c >>> shift) & 255;
const opacity = (c: number) => (c >>> 24) / 255;

const argb = (alpha: number, [r, g, b]: number[]) =>
  ((Math.round(alpha * 255) << 24) |
    (Math.round(r) << RED) |
    (Math.round(g) << GREEN) |
    Math.round(b)) >>>
  0;
const rgb = (c: number) => [RED, GREEN, BLUE].map(s => channel(c, s));

export const alpha = (c: number, k: number) => argb(clamp(k, 0, 1), rgb(c));
export const fade = (c: number, k: number) => alpha(c, opacity(c) * k);
export const clear = (c: number) => alpha(c, 0);

export function mix(a: number, b: number, t: number): number {
  const k = clamp(t, 0, 1);
  const to = rgb(b);
  return argb(
    opacity(a) + (opacity(b) - opacity(a)) * k,
    rgb(a).map((v, i) => v + (to[i] - v) * k),
  );
}
export const lighten = (c: number, t: number) =>
  mix(c, alpha(0xffffffff, opacity(c)), t);
export const darken = (c: number, t: number) =>
  mix(c, alpha(0xff000000, opacity(c)), t);

/** Hue in degrees, saturation and lightness 0 to 1. */
function toHsl(c: number): [number, number, number] {
  const [r, g, b] = rgb(c).map(v => v / 255);
  const most = Math.max(r, g, b);
  const least = Math.min(r, g, b);
  const l = (most + least) / 2;
  const d = most - least;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - most - least) : d / (most + least);
  const h =
    most === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : most === g
      ? (b - r) / d + 2
      : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h: number, s: number, l: number): number {
  const a = s * Math.min(l, 1 - l);
  const at = (n: number) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return argb(1, [at(0), at(8), at(4)]);
}
/** Around the colour wheel, the short way. */
function mixHue(a: number, b: number, k: number): number {
  const [h, s, l] = toHsl(a);
  const [h2, s2, l2] = toHsl(b);
  const apart = h2 - h;
  const turn = Math.abs(apart) > 180 ? apart - 360 * Math.sign(apart) : apart;
  return fromHsl(
    (h + turn * k + 360) % 360,
    s + (s2 - s) * k,
    l + (l2 - l) * k,
  );
}

/** Where `x` falls among the rising `stops`, and how far it is to the next. */
export function between(stops: number[], x: number): [number, number] {
  if (x <= stops[0]) return [0, 0];
  const next = stops.findIndex((s, i) => i > 0 && x <= s);
  if (next < 0) return [stops.length - 1, 0];
  const from = stops[next - 1];
  return [next - 1, (x - from) / Math.max(1e-6, stops[next] - from)];
}
export function ramp(stops: number[], colours: number[], x: number): number {
  const [i, k] = between(stops, x);
  return k ? mixHue(colours[i], colours[i + 1], k) : colours[i];
}

export function parseColour(text: string): number | null {
  const hex = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.exec(text)?.[1];
  if (!hex) return null;
  const value = parseInt(hex, 16);
  return hex.length === 6 ? alpha(value, 1) : value;
}
export const hexOf = (c: number) =>
  `#${c.toString(16).toUpperCase().padStart(8, '0')}`;
export const css = (c: number) =>
  `rgba(${rgb(c).join()},${Number(opacity(c).toFixed(4))})`;
/** For a gradient's stop, which takes its opacity apart. */
export const stopOf = (c: number) => ({
  stopColor: `rgb(${rgb(c).join()})`,
  stopOpacity: opacity(c),
});

/** GlassTheme's colours. */
export const COLOURS: Record<Look, Record<string, number>> = {
  night: table({
    accent: 0xff5ddbb6,
    good: 0xff5bd382,
    warn: 0xffffb870,
    danger: 0xffffb4ab,
    glowAccent: 0xff2ff0bd,
    glowGood: 0xff3be07a,
    glowWarn: 0xffffa23a,
    glowDanger: 0xffff5a4f,
    fuel: 0xfff6c343,
    regen: 0xff58b9ff,
    regenText: 0xff8ccbff,
    text: 0xffe7f2ed,
    text2: 0xa8e7f2ed,
    text3: 0x66e7f2ed,
    etch: 0x38ffffff,
    white: 0xffffffff,
    black: 0xff000000,
  }),
  day: table({
    accent: 0xff007a62,
    good: 0xff1f7a3f,
    warn: 0xffa6601c,
    danger: 0xffba1a1a,
    glowAccent: 0xff00a884,
    glowGood: 0xff1fa650,
    glowWarn: 0xffe08a12,
    glowDanger: 0xffe5342b,
    fuel: 0xffcf9410,
    regen: 0xff1c6fd6,
    regenText: 0xff1759b3,
    text: 0xff0b1a15,
    text2: 0xa80b1a15,
    text3: 0x6b0b1a15,
    etch: 0x3d0b281e,
    white: 0xffffffff,
    black: 0xff000000,
  }),
};
