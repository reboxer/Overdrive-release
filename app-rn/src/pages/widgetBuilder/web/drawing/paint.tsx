// Browser: what the drawings share: gradients, boxes and arcs.
import React, { useId } from 'react';
import {
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { stopOf } from '../engine/colour';
import type { BuiltLayer } from '../engine/layer';
import { num } from '../engine/values';
import type { Widget } from '../engine/widget';

export interface DrawingProps {
  widget: Widget;
  layer: BuiltLayer;
}

export const WHITE = 0xffffffff;
export const BLACK = 0xff000000;

/** A fixed place or size, or what it is without one. */
export const place = ({ vals }: BuiltLayer, key: string, other: number) =>
  num(vals[key]) ?? other;
/** A reading on its way to its newest value; null while it is unknown. */
export function gliding(l: BuiltLayer, key: string): number | null {
  const v = num(l.vals[key]);
  return v === null ? null : l.springs[key]?.value ?? v;
}

type Point = [x: number, y: number];
/** Colours and how far along each is. */
export type Stops = [at: number, colour: number][];
/** Evenly spread. */
export const spread = (...colours: number[]): Stops =>
  colours.map((c, i) => [i / (colours.length - 1), c]);

const stopsOf = (stops: Stops) =>
  stops.map(([at, colour], i) => (
    <Stop key={i} offset={at} {...stopOf(colour)} />
  ));

/** What is inside is filled with a gradient from one point to another. */
export function Shade({
  from,
  to,
  stops,
  children,
}: {
  from: Point;
  to: Point;
  stops: Stops;
  children: (paint: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <>
      <Defs>
        <LinearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1={from[0]}
          y1={from[1]}
          x2={to[0]}
          y2={to[1]}
        >
          {stopsOf(stops)}
        </LinearGradient>
      </Defs>
      {children(`url(#${id})`)}
    </>
  );
}

/** An oval of light or shadow, from its middle out. */
export function Glow({
  cx,
  cy,
  rx,
  ry = rx,
  stops,
  opacity,
}: {
  cx: number;
  cy: number;
  rx: number;
  ry?: number;
  stops: Stops;
  opacity?: number;
}) {
  const id = useId();
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          {stopsOf(stops)}
        </RadialGradient>
      </Defs>
      <Ellipse
        cx={cx}
        cy={cy}
        rx={Math.max(0, rx)}
        ry={Math.max(0, ry)}
        fill={`url(#${id})`}
        opacity={opacity}
      />
    </>
  );
}

/** A box with corners no rounder than it can have. */
export function Box({
  w,
  h,
  r = 0,
  ...rest
}: { x: number; y: number; w: number; h: number; r?: number } & Omit<
  React.ComponentProps<typeof Rect>,
  'width' | 'height' | 'rx'
>) {
  if (w <= 0 || h <= 0) return null;
  return (
    <Rect
      {...rest}
      width={w}
      height={h}
      rx={Math.max(0, Math.min(r, w / 2, h / 2))}
    />
  );
}

/** Part of a circle: degrees from three o'clock, clockwise; a negative sweep goes the other way, as on the car. */
export function arc(
  cx: number,
  cy: number,
  r: number,
  start: number,
  sweep: number,
): string {
  if (r <= 0) return '';
  const at = (degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`;
  };
  const turn = Math.min(360, Math.max(-360, sweep));
  // In two halves: one arc can't go all the way around.
  const half = `A${r} ${r} 0 0 ${turn > 0 ? 1 : 0} `;
  return `M${at(start)}${half}${at(start + turn / 2)}${half}${at(
    start + turn,
  )}`;
}
/** The near or the far half of an oval seen from above, left to right. */
export const rim = (
  cx: number,
  rx: number,
  ry: number,
  y: number,
  far = false,
) => `M${cx - rx} ${y}a${rx} ${ry} 0 0 ${far ? 1 : 0} ${2 * rx} 0`;
