// Browser: the plain layers: ring, bar, text, trace, glow and shape.
import React from 'react';
import { Ellipse, G, Line, Path, Rect, Text, TSpan } from 'react-native-svg';
import { clamp } from '@lib/values';
import { alpha, clear, css, fade, lighten } from '../engine/colour';
import { BEFORE, FONT, UNIT_GAP, UNIT_SIZE } from '../engine/measure';
import { wordOf } from '../engine/values';
import { traceSeconds } from '../engine/widget';
import {
  arc,
  Box,
  gliding,
  Glow,
  place,
  Shade,
  type DrawingProps,
} from './paint';

/** The light around a gauge: how much wider each layer of it is, and how strong. */
const HALO = [
  [10, 0.07],
  [6, 0.1],
  [3, 0.16],
];
/** Less than this isn't drawn. */
const EMPTY = 0.002;

function readGauge({ widget, layer }: DrawingProps) {
  const { colours, theme } = widget;
  const colour = widget.colour(layer, 'color', colours.glowAccent);
  const share = clamp(gliding(layer, 'value') ?? 0, 0, 1);
  const glow =
    clamp(place(layer, 'glow', 1), 0, 4) * (theme === 'night' ? 1 : 0.6);
  return {
    track: widget.colour(layer, 'track', colours.etch),
    fill:
      colour === null || share <= EMPTY
        ? null
        : {
            share,
            paint: css(colour),
            halo: HALO.map(([wider, k]) => ({
              wider,
              paint: css(fade(colour, k * glow)),
            })),
            shine: (k: number) => css(fade(lighten(colour, 0.6), k)),
          },
  };
}

export function Ring(props: DrawingProps) {
  const { layer: l } = props;
  const { track, fill } = readGauge(props);
  const r = place(l, 'r', 54);
  const width = clamp(place(l, 'width', 12), 0, 200);
  const sweep = place(l, 'sweep', 270);
  const along = (radius: number, share: number) =>
    arc(
      place(l, 'cx', 80),
      place(l, 'cy', 92),
      radius,
      place(l, 'start', 135),
      sweep * share,
    );
  const line = fill ? along(r, fill.share) : '';
  return (
    <G fill="none" strokeLinecap="round">
      {track !== null && (
        <Path d={along(r, 1)} stroke={css(track)} strokeWidth={width} />
      )}
      {fill && (
        <>
          {fill.halo.map(({ wider, paint }) => (
            <Path
              key={wider}
              d={line}
              stroke={paint}
              strokeWidth={width + wider}
            />
          ))}
          <Path d={line} stroke={fill.paint} strokeWidth={width} />
          <Path
            d={along(r - width * 0.18, fill.share)}
            stroke={fill.shine(0.55)}
            strokeWidth={Math.max(1, width * 0.28)}
          />
        </>
      )}
    </G>
  );
}

export function Bar(props: DrawingProps) {
  const { layer: l } = props;
  const { track, fill } = readGauge(props);
  const [x, y] = [place(l, 'x', 26), place(l, 'y', 140)];
  const [w, h] = [place(l, 'w', 220), place(l, 'h', 9)];
  const r = h / 2;
  const full = fill ? Math.max(h, w * fill.share) : 0;
  return (
    <>
      {track !== null && <Box {...{ x, y, w, h, r }} fill={css(track)} />}
      {fill && (
        <>
          {fill.halo.map(({ wider, paint }) => (
            <Box
              key={wider}
              x={x - wider / 2}
              y={y - wider / 2}
              w={full + wider}
              h={h + wider}
              r={r + wider / 2}
              fill={paint}
            />
          ))}
          <Box {...{ x, y, h, r }} w={full} fill={fill.paint} />
          <Box
            x={x + r * 0.6}
            y={y + h * 0.18}
            w={full - r * 1.2}
            h={h * 0.24}
            r={h * 0.12}
            fill={fill.shine(0.5)}
          />
        </>
      )}
    </>
  );
}

const ANCHORS = ['start', 'middle', 'end'] as const;
/** Every space counts, and the unit follows the number in any language. */
const AS_WRITTEN: object = { style: { whiteSpace: 'pre', direction: 'ltr' } };

/** Drawn at 500, 600 or 700. */
const weightOf = (v: number) => (v >= 700 ? 700 : v >= 600 ? 600 : 500);

export function Words({ widget, layer: l }: DrawingProps) {
  const { text } = widget.colours;
  const colour = widget.colour(l, 'color', text) ?? text;
  const size = clamp(place(l, 'size', 24), 1, 300);
  const unit = widget.str(l, 'unit');
  return (
    <Text
      x={place(l, 'x', 26)}
      y={place(l, 'y', 100)}
      textAnchor={ANCHORS[2 * (BEFORE[wordOf(l.vals.align)] ?? 0)]}
      fontFamily={FONT}
      fontSize={size}
      fontWeight={weightOf(place(l, 'weight', 600))}
      fill={css(colour)}
      {...AS_WRITTEN}
    >
      {widget.str(l, 'text')}
      {!!unit && (
        <TSpan
          dx={size * UNIT_GAP}
          fontSize={size * UNIT_SIZE}
          fontWeight={500}
          fill={css(fade(colour, 0.5))}
        >
          {unit}
        </TSpan>
      )}
    </Text>
  );
}

export function Trace({ widget, layer: l }: DrawingProps) {
  const last = l.history.at(-1);
  if (!last) return null;
  const span = traceSeconds(l.vals.window) * 1000;
  const from = last.t - span;
  const points = l.history.filter(p => p.t >= from - 1000);
  if (points.length < 2) return null;
  const [x, y] = [place(l, 'x', 150), place(l, 'y', 40)];
  const [w, h] = [place(l, 'w', 200), place(l, 'h', 70)];
  // Zero is always in view.
  const low = Math.min(0, ...points.map(p => p.v));
  const most = Math.max(0, ...points.map(p => p.v));
  const high = most - low < 1e-3 ? low + 1 : most;
  const atY = (v: number) => y + h - ((v - low) / (high - low)) * h;
  const atX = (t: number) => x + Math.max(0, (t - from) / span) * w;
  const line = `M${points.map(p => `${atX(p.t)} ${atY(p.v)}`).join('L')}`;
  const zero = atY(0);
  const { glowAccent, text } = widget.colours;
  const colour = widget.colour(l, 'color', glowAccent) ?? glowAccent;
  const fill = clamp(place(l, 'fill', 0.2), 0, 1);
  const trace = {
    d: line,
    fill: 'none',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <>
      {fill > 0 && (
        <Shade
          from={[0, y]}
          to={[0, y + h]}
          stops={[
            [0, fade(colour, fill)],
            [1, clear(colour)],
          ]}
        >
          {paint => (
            <Path
              d={`${line}L${atX(last.t)} ${zero}L${atX(points[0].t)} ${zero}Z`}
              fill={paint}
            />
          )}
        </Shade>
      )}
      <Path
        {...trace}
        stroke={css(fade(colour, widget.theme === 'night' ? 0.16 : 0.1))}
        strokeWidth={6}
      />
      <Path {...trace} stroke={css(colour)} strokeWidth={2.2} />
      {low < 0 && (
        <Line
          x1={x}
          x2={x + w}
          y1={zero}
          y2={zero}
          stroke={css(fade(text, 0.18))}
          strokeWidth={1}
          strokeLinecap="round"
        />
      )}
    </>
  );
}

export function Pulse({ widget, layer: l }: DrawingProps) {
  const colour = widget.colour(l, 'color', widget.colours.glowAccent);
  if (colour === null) return null;
  const turns = widget.seconds / Math.max(0.6, place(l, 'period', 2.4));
  // Held still it is a little dimmer than halfway.
  const [strength, size] = widget.allows('ambient')
    ? [0.675 + 0.325 * wave(turns), 0.95 + 0.05 * wave(turns)]
    : [0.6, 1];
  return (
    <Glow
      cx={place(l, 'cx', 80)}
      cy={place(l, 'cy', 92)}
      rx={Math.max(0.1, place(l, 'r', 80)) * size}
      stops={[
        [0, alpha(colour, 0.5)],
        [0.5, alpha(colour, 0.2)],
        [1, clear(colour)],
      ]}
      opacity={strength * (widget.theme === 'night' ? 1 : 0.7)}
    />
  );
}
/** Between -1 and 1, once around each turn. */
export const wave = (turns: number) => Math.sin(turns * 2 * Math.PI);

export function Shape({ widget, layer: l }: DrawingProps) {
  const [x, y] = [place(l, 'x', 0), place(l, 'y', 0)];
  const [w, h] = [place(l, 'w', 40), place(l, 'h', 40)];
  const [cx, cy] = [x + w / 2, y + h / 2];
  const fill = widget.colour(l, 'fill', null);
  const stroke = widget.colour(l, 'stroke', null);
  const paint = {
    fill: fill === null ? 'none' : css(fill),
    stroke: stroke === null ? 'none' : css(stroke),
    strokeWidth: clamp(place(l, 'strokeWidth', 2), 0, 100),
  };
  const turned = `rotate(${gliding(l, 'rotate') ?? 0} ${cx} ${cy})`;
  const { shape, d } = l.vals;
  if (shape === 'path')
    return typeof d === 'string' ? (
      <Path {...paint} d={d} transform={`${turned} translate(${x} ${y})`} />
    ) : null;
  if (w <= 0 || h <= 0) return null;
  if (shape === 'circle')
    return (
      <Ellipse
        {...paint}
        cx={cx}
        cy={cy}
        rx={w / 2}
        ry={h / 2}
        transform={turned}
      />
    );
  const r = clamp(place(l, 'radius', 0), 0, Math.min(w, h) / 2);
  return (
    <Rect
      {...paint}
      {...{ x, y }}
      width={w}
      height={h}
      rx={r}
      transform={turned}
    />
  );
}
