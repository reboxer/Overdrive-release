// Browser: the car from above, nose to the right: its battery, motors and tyres, and where the energy goes. On the
// car this is the Power & tyres widget's own drawing (GlassPowerView).
import React from 'react';
import { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';
import { clamp } from '@lib/values';
import {
  alpha,
  clear,
  css,
  fade,
  lighten,
  parseColour,
  ramp,
} from '../engine/colour';
import { partsOf } from '../engine/layerTypes';
import { FONT, textWidth } from '../engine/measure';
import { num, tyreText, unitWord } from '../engine/values';
import type { Widget } from '../engine/widget';
import Crop from './Crop';
import {
  Box,
  gliding,
  Glow,
  Shade,
  spread,
  WHITE,
  type DrawingProps,
  type Stops,
} from './paint';

/** The middle line, the axles, the wheels and the battery. */
const MIDDLE = 92;
const REAR = 198;
const FRONT = 350;
const LEFT = 40;
const RIGHT = 144;
const WHEEL = { w: 44, h: 22 };
const PACK = { x: 236, y: 77, w: 76, h: 30, cx: 274, end: 312, bottom: 107 };
/** Where an axle meets its wheels. */
const TOP = LEFT + WHEEL.h / 2 + 3;
const BOTTOM = RIGHT - WHEEL.h / 2 - 3;

const BODY =
  'M180 47 H352 C378 47 386 67.25 386 92 C386 116.75 378 137 352 137 H180 C164 137 160 119 160 92 C160 65 164 47 180 47 Z' +
  ' M310 56.9 Q324 92 310 127.1 M228 59.6 Q218 92 228 124.4 M387 86 L391 92 L387 98';

const shades = (...hexes: string[]) => hexes.map(h => parseColour(h) ?? 0);

/** An open arrow head at a point, going (dx, dy). */
function arrow(x: number, y: number, dx: number, dy: number) {
  const size = 5;
  const [back, side] = [size, size * 0.8];
  const at = (s: number) =>
    `${x - dx * back - dy * side * s} ${y - dy * back + dx * side * s}`;
  return `M${at(1)}L${x} ${y}L${at(-1)}`;
}

interface Scene {
  widget: Widget;
  night: boolean;
  has: (part: string) => boolean;
  /** Outlines, and what the energy is drawn in. */
  line: string;
  flow: number;
  charging: boolean;
  /** Energy goes back into the battery. */
  regen: boolean;
  /** How fast the dots march. */
  speed: number;
  axles: { x: number; on: boolean; motor: number; pack: number }[];
}

function Cables({ has, line, flow, regen, axles }: Scene) {
  return axles.map(({ x, on, motor, pack }) => {
    const paint = {
      stroke: on ? css(fade(flow, 0.9)) : line,
      strokeWidth: on ? 2 : 1.4,
      fill: 'none',
    };
    const out = Math.sign(motor - pack);
    const heads = regen
      ? [
          has('pack') && arrow(pack + out * 2, MIDDLE, -out, 0),
          arrow(x, MIDDLE - 18, 0, 1),
          arrow(x, MIDDLE + 18, 0, -1),
        ]
      : [
          has('pack') && arrow(motor, MIDDLE, out, 0),
          arrow(x, TOP + 2, 0, -1),
          arrow(x, BOTTOM - 2, 0, 1),
        ];
    return (
      <G key={x} {...paint}>
        <Line x1={x} x2={x} y1={TOP} y2={BOTTOM} />
        {has('pack') && <Line x1={pack} x2={motor} y1={MIDDLE} y2={MIDDLE} />}
        {on && <Path d={heads.filter(Boolean).join('')} />}
      </G>
    );
  });
}

type Run = [x0: number, y0: number, x1: number, y1: number];
/** Dots march along the cables, quicker with more power. */
function Dots({ widget, has, flow, regen, charging, speed, axles }: Scene) {
  const runs: Run[] = axles
    .filter(a => a.on)
    .flatMap(({ x, motor, pack }): Run[] => [
      ...(has('pack') ? [[pack, MIDDLE, motor, MIDDLE] as Run] : []),
      [x, MIDDLE - 12, x, TOP],
      [x, MIDDLE + 12, x, BOTTOM],
    ]);
  if (charging && has('port'))
    runs.push([PACK.cx, PACK.bottom + 19, PACK.cx, PACK.bottom + 1]);
  const gone = widget.seconds * speed;
  return runs.flatMap(([x0, y0, x1, y1], r) => {
    const length = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    const count = Math.max(1, Math.round(length / 14));
    return Array.from({ length: count }, (_, i) => {
      const along = (gone / length + i / count) % 1;
      const k = regen ? 1 - along : along;
      return (
        <Circle
          key={`${r}.${i}`}
          cx={x0 + (x1 - x0) * k}
          cy={y0 + (y1 - y0) * k}
          r={1.8}
          fill={css(lighten(flow, 0.4))}
        />
      );
    });
  });
}

function Motor({ x, on, night, flow }: { x: number; on: boolean } & Scene) {
  const [a, b, c, d] = night
    ? shades('#1B2221', '#8E9C98', '#29322F', '#171D1C')
    : shades('#8C9793', '#FFFFFF', '#A8B2AE', '#86908C');
  const metal: Stops = [
    [0, a],
    [0.3, b],
    [0.7, c],
    [1, d],
  ];
  return (
    <>
      <Shade from={[x - 8, 0]} to={[x + 8, 0]} stops={metal}>
        {paint => (
          <Box x={x - 8} y={MIDDLE - 15.5} w={16} h={31} r={6} fill={paint} />
        )}
      </Shade>
      <Box
        x={x - 4}
        y={MIDDLE - 9.5}
        w={8}
        h={19}
        r={3.5}
        fill={on ? css(flow) : night ? '#0B100F' : '#25302C'}
      />
      {on && (
        <Glow
          cx={x}
          cy={MIDDLE}
          rx={26}
          stops={[
            [2 / 26, alpha(flow, 0.45)],
            [1, clear(flow)],
          ]}
        />
      )}
    </>
  );
}

/** Ten cells, lit to the charge. */
function Pack({ widget, night, soc }: { soc: number } & Scene) {
  const t = widget.colours;
  const lit = ramp(
    [0, 10, 18, 26, 34],
    [t.glowDanger, t.glowDanger, t.glowWarn, t.glowWarn, t.glowAccent],
    soc,
  );
  const shell = night
    ? shades('#3A4543', '#101615')
    : shades('#F4F7F5', '#C9D2CE');
  const { x, y, w, h } = PACK;
  return (
    <>
      <Shade from={[0, y]} to={[0, y + h]} stops={spread(...shell)}>
        {paint => <Box {...{ x, y, w, h }} r={6} fill={paint} />}
      </Shade>
      <Box
        x={x + 0.5}
        y={y + 0.5}
        w={w - 1}
        h={h - 1}
        r={6}
        fill="none"
        stroke={css(alpha(WHITE, night ? 0.22 : 0.9))}
        strokeWidth={1}
      />
      {Array.from({ length: 10 }, (_, i) => (
        <Box
          key={i}
          x={x + 5 + i * 6.8}
          y={y + 5}
          w={5.2}
          h={h - 10}
          r={1.4}
          fill={
            i < Math.round(soc / 10)
              ? css(lit)
              : night
              ? 'rgba(0,0,0,0.45)'
              : 'rgba(11,40,30,0.12)'
          }
        />
      ))}
    </>
  );
}

function Port({ widget, line, charging }: Scene) {
  const accent = css(widget.colours.glowAccent);
  const x = PACK.cx;
  const y = PACK.bottom + 21;
  const end = PACK.bottom + 2;
  return (
    <G fill="none" stroke={charging ? accent : line} strokeWidth={1.4}>
      <Rect x={x - 4.5} y={y} width={9} height={9} rx={2.5} />
      <Path d={`M${x - 2} ${y}v-3M${x + 2} ${y}v-3`} />
      {charging && (
        <Path
          d={`M${x} ${y - 4}V${end}${arrow(x, end, 0, -1)}`}
          strokeWidth={2}
        />
      )}
    </G>
  );
}

interface Wheel {
  id: string;
  x: number;
  y: number;
  bar: number | null;
  /** Outside the car's own band. */
  bad: boolean;
}

function Tyre({ x: cx, y: cy, bar, bad, night, widget }: Wheel & Scene) {
  const { w, h } = WHEEL;
  const [x, y] = [cx - w / 2, cy - h / 2];
  const { glowWarn, text } = widget.colours;
  const [a, b, c] = night
    ? shades('#4A5250', '#262C2B', '#0F1312')
    : shades('#56605D', '#2E3634', '#161C1A');
  const rubber: Stops = [
    [0, a],
    [0.45, b],
    [1, c],
  ];
  const treads = Array.from({ length: 8 }, (_, i) => {
    const at = x + 5 + ((i + 1) * (w - 10)) / 9;
    return `M${at} ${y + 4}L${at - 1.5} ${y + h - 4}`;
  });
  const outline = { x: x + 0.5, y: y + 0.5, w: w - 1, h: h - 1, r: 9 };
  const reach = w * 0.75;
  return (
    <>
      {bad && (
        <Glow
          cx={cx}
          cy={cy}
          rx={reach}
          stops={[
            [2 / reach, alpha(glowWarn, 0.5)],
            [1, clear(glowWarn)],
          ]}
        />
      )}
      <Shade from={[0, y]} to={[0, y + h]} stops={rubber}>
        {paint => <Box {...{ x, y, w, h }} r={9} fill={paint} />}
      </Shade>
      <Path
        d={treads.join('')}
        stroke={css(alpha(WHITE, night ? 0.16 : 0.22))}
        strokeWidth={1}
      />
      {bar === null && (
        <Box
          {...outline}
          fill="none"
          stroke={css(fade(text, 0.5))}
          strokeWidth={1}
          strokeDasharray={[3, 3]}
        />
      )}
      {bad && (
        <Box
          {...outline}
          fill="none"
          stroke={css(glowWarn)}
          strokeWidth={1.6}
        />
      )}
    </>
  );
}

/** In the car's tyre unit; one outside the band stands out on a plate. */
function Pressure({ x, y, bar, bad, night, widget }: Wheel & Scene) {
  const { env, colours } = widget;
  const unit = String(unitWord('tyre_unit', env.units));
  const text = bar === null ? '–' : tyreText(bar, unit, env.mark);
  const rear = x === REAR;
  // Beside the wheel, towards the middle of the car.
  const at = x + (rear ? 1 : -1) * (WHEEL.w / 2 + 8);
  const base = y + 6;
  if (!bad)
    return (
      <Text
        x={at}
        y={base}
        textAnchor={rear ? 'start' : 'end'}
        fontFamily={FONT}
        fontSize={15}
        fontWeight={600}
        fill={css(colours.text2)}
      >
        {text}
      </Text>
    );
  const number = textWidth(text, 600, 22);
  const width = number + textWidth(unit, 500, 11) + 18;
  const left = rear ? at - 4 : at - width + 6;
  return (
    <>
      <Box
        x={left}
        y={base - 21}
        w={width}
        h={27}
        r={13.5}
        fill={css(alpha(night ? 0xff0b1210 : WHITE, 0.85))}
        stroke={css(colours.glowWarn)}
        strokeWidth={1.5}
      />
      <Text
        x={left + 8}
        y={base}
        fontFamily={FONT}
        fontSize={22}
        fontWeight={600}
        fill={css(colours.warn)}
      >
        {text}
      </Text>
      <Text
        x={left + 10 + number}
        y={base}
        fontFamily={FONT}
        fontSize={11}
        fontWeight={500}
        fill={css(fade(colours.warn, 0.8))}
      >
        {unit}
      </Text>
    </>
  );
}

export default function Car({ widget, layer: l }: DrawingProps) {
  const { vals } = l;
  const t = widget.colours;
  const night = widget.theme === 'night';
  const parts = partsOf(l.src);
  const power = num(vals.power) ?? 0;
  const moving = vals.phase === 'driving' && power !== 0;
  const regen = moving && power < 0;
  const charging = vals.phase === 'charging';
  const scene: Scene = {
    widget,
    night,
    has: part => parts.has(part),
    line: css(fade(t.text, night ? 0.2 : 0.26)),
    flow: regen ? t.regen : t.glowAccent,
    charging,
    regen,
    speed: 24 + Math.min(150, Math.abs(gliding(l, 'power') ?? 0) * 0.9),
    axles: [
      {
        x: REAR,
        on: moving && vals.drive !== 'fwd',
        motor: REAR + 8,
        pack: PACK.x,
      },
      {
        x: FRONT,
        on: moving && vals.drive !== 'rwd',
        motor: FRONT - 8,
        pack: PACK.end,
      },
    ],
  };
  const { has } = scene;
  // The car's own band; an unknown charge counts as half full, as on the car.
  const band = (name: string, other: number) =>
    clamp(num(widget.lookup(name)) ?? other, 0, 10);
  const low = band('tyre_low_bar', 2.34);
  const high = band('tyre_high_bar', 3.1);
  const wheels = [
    { id: 'rl', x: REAR, y: LEFT },
    { id: 'fl', x: FRONT, y: LEFT },
    { id: 'rr', x: REAR, y: RIGHT },
    { id: 'fr', x: FRONT, y: RIGHT },
  ].map((w): Wheel => {
    const bar = num(vals[w.id]);
    return { ...w, bar, bad: bar !== null && (bar < low || bar > high) };
  });
  return (
    <Crop layer={l}>
      <G strokeLinecap="round" strokeLinejoin="round">
        {has('body') && (
          <Path d={BODY} fill="none" stroke={scene.line} strokeWidth={1.4} />
        )}
        {has('flow') && <Cables {...scene} />}
        {has('flow') && (moving || charging) && widget.allows('drive') && (
          <Dots {...scene} />
        )}
        {has('motors') &&
          scene.axles.map(a => (
            <Motor key={a.x} {...scene} x={a.x} on={a.on} />
          ))}
        {has('pack') && <Pack {...scene} soc={num(vals.soc) ?? 50} />}
        {has('port') && <Port {...scene} />}
        {has('tyres') && wheels.map(w => <Tyre key={w.id} {...scene} {...w} />)}
        {has('pressures') &&
          wheels.map(w => <Pressure key={w.id} {...scene} {...w} />)}
      </G>
    </Crop>
  );
}
