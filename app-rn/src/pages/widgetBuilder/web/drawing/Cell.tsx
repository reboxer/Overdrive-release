// Browser: the glass cell: a liquid inside a glass tube with metal ends (CellPainter.kt).
import React, { useId } from 'react';
import { ClipPath, Defs, Ellipse, G, Line, Path } from 'react-native-svg';
import { clamp } from '@lib/values';
import { alpha, clear, css, darken, lighten } from '../engine/colour';
import type { Look } from '../engine/types';
import {
  BLACK,
  Box,
  gliding,
  Glow,
  place,
  rim,
  Shade,
  spread,
  WHITE,
  type DrawingProps,
  type Stops,
} from './paint';

const BOLT = 'M1.3 -4.6 L-2.4 0.7 H0 L-1.2 4.6 L2.5 -0.8 H0.2 Z';
const INK = 0xff0b281e;

/** The tube from the top down: nub, cap, glass, base. */
function shapeOf(x: number, y: number, w: number, h: number) {
  const rx = w / 2;
  const ry = rx * 0.3;
  const nubRx = rx * 0.34;
  const nubRy = nubRx * 0.3;
  const nub = y + nubRy;
  const cap = nub + 6;
  const glass = cap + 12;
  const bottom = y + h - ry;
  const base = bottom - 9;
  const liquid = Math.max(0.5, rx - 3);
  return {
    left: x,
    right: x + w,
    cx: x + rx,
    rx,
    ry,
    nubRx,
    nubRy,
    nub,
    cap,
    glass,
    base,
    bottom,
    /** The liquid's own half width and height, seen from above. */
    liquidRx: liquid,
    liquidRy: (ry * liquid) / rx,
    levelY: (share: number) => base - share * (base - glass - 2),
  };
}
type Tube = ReturnType<typeof shapeOf>;

const SHADOW: Record<Look, [colour: number, strength: number]> = {
  night: [BLACK, 0.55],
  day: [0xff12291f, 0.26],
};

function Back({ c, look }: { c: Tube; look: Look }) {
  const night = look === 'night';
  const [shadow, strength] = SHADOW[look];
  const edge = night ? WHITE : INK;
  const glass: Stops = [
    [0, alpha(edge, night ? 0.15 : 0.14)],
    [night ? 0.14 : 0.16, alpha(edge, 0.05)],
    [0.5, night ? alpha(BLACK, 0.16) : alpha(WHITE, 0.4)],
    [night ? 0.86 : 0.84, alpha(edge, 0.05)],
    [1, alpha(edge, night ? 0.12 : 0.15)],
  ];
  return (
    <>
      <Glow
        cx={c.cx + 8}
        cy={(c.glass + c.bottom) / 2 + 9}
        rx={c.rx * 1.3}
        ry={(c.bottom - c.glass) / 2 + 16}
        stops={[
          [0, alpha(shadow, strength * 0.8)],
          [0.55, alpha(shadow, strength * 0.36)],
          [1, clear(shadow)],
        ]}
      />
      <Glow
        cx={c.cx + 5}
        cy={c.bottom + 3}
        rx={c.rx * 1.18}
        ry={c.ry * 1.25}
        stops={spread(alpha(shadow, strength * 1.3), clear(shadow))}
      />
      <Shade from={[c.left, 0]} to={[c.right, 0]} stops={glass}>
        {paint => (
          <Box
            x={c.left}
            y={c.glass}
            w={c.rx * 2}
            h={c.base - c.glass}
            fill={paint}
          />
        )}
      </Shade>
    </>
  );
}

function Liquid({
  c,
  look,
  colour,
  level,
  speed,
}: {
  c: Tube;
  look: Look;
  colour: number;
  level: number;
  /** While it rises or falls its surface swells. */
  speed: number;
}) {
  const inside = useId();
  const surface = useId();
  const night = look === 'night';
  const top = c.levelY(level);
  const h = c.base - top;
  const left = c.cx - c.liquidRx;
  const ry = c.liquidRy + Math.min(2.2, speed * 2);
  const dark = night ? [0.5, 0.18, 0.22, 0.55] : [0.34, 0.1, 0.15, 0.4];
  const body: Stops = [
    [0, darken(colour, dark[0])],
    [0.12, darken(colour, dark[1])],
    [0.3, lighten(colour, night ? 0.38 : 0.3)],
    [0.44, colour],
    [0.8, darken(colour, dark[2])],
    [1, darken(colour, dark[3])],
  ];
  const depth: Stops = [
    [0, alpha(WHITE, 0.26)],
    [0.22, clear(WHITE)],
    [1, alpha(BLACK, night ? 0.3 : 0.14)],
  ];
  const box = { x: left, y: top, w: c.liquidRx * 2, h };
  const light = lighten(colour, 0.65);
  return (
    <>
      {level > 0.001 && (
        <Glow
          cx={c.cx}
          cy={top + h / 2}
          rx={c.rx * 1.35 + 12}
          ry={h / 2 + 24}
          stops={[
            [0, alpha(colour, night ? 0.36 : 0.2)],
            [0.45, alpha(colour, night ? 0.13 : 0.07)],
            [1, clear(colour)],
          ]}
          opacity={Math.min(1, level * 5)}
        />
      )}
      {level > 0.006 && (
        <>
          <Defs>
            <ClipPath id={inside}>
              <Box {...box} />
            </ClipPath>
            <ClipPath id={surface}>
              <Ellipse cx={c.cx} cy={top} rx={c.liquidRx} ry={ry} />
            </ClipPath>
          </Defs>
          <Shade from={[left, 0]} to={[c.cx + c.liquidRx, 0]} stops={body}>
            {paint => <Box {...box} fill={paint} />}
          </Shade>
          <Shade from={[0, top]} to={[0, c.base]} stops={depth}>
            {paint => <Box {...box} fill={paint} />}
          </Shade>
          <G clipPath={`url(#${inside})`}>
            <Glow
              cx={c.cx - c.liquidRx * 0.1}
              cy={top + 12}
              rx={c.liquidRx * 1.1}
              ry={16}
              stops={spread(alpha(light, 0.5), clear(light))}
            />
          </G>
          <G clipPath={`url(#${surface})`}>
            <Glow
              cx={c.cx - c.liquidRx * 0.28}
              cy={top - ry * 0.24}
              rx={c.liquidRx * 1.5}
              ry={ry * 1.5}
              stops={[
                [0, lighten(colour, night ? 0.62 : 0.5)],
                [0.55, lighten(colour, night ? 0.28 : 0.2)],
                [1, colour],
              ]}
              opacity={0.96}
            />
          </G>
          <Path
            d={rim(c.cx, c.liquidRx - 0.5, ry - 0.3, top)}
            fill="none"
            stroke={css(alpha(lighten(colour, 0.78), 0.85))}
          />
        </>
      )}
    </>
  );
}

/** A ring around the tube at the charge limit. */
function Limit({ c, look, at }: { c: Tube; look: Look; at: number }) {
  const night = look === 'night';
  const ink = night ? WHITE : 0xff0b1a15;
  const rx = c.rx + 1.2;
  const ry = (c.ry * rx) / c.rx;
  const y = c.levelY(at);
  return (
    <G fill="none">
      <Path
        d={rim(c.cx, rx, ry, y, true)}
        stroke={css(alpha(ink, 0.35))}
        strokeWidth={0.8}
        strokeDasharray={[2, 2]}
      />
      <Path
        d={rim(c.cx, rx, ry, y)}
        stroke={css(alpha(ink, night ? 0.92 : 0.8))}
        strokeWidth={1.5}
      />
    </G>
  );
}

const METAL_AT = [0, 0.1, 0.26, 0.37, 0.64, 0.87, 1];
const METAL: Record<Look, number[]> = {
  night: [
    0xff1b2221, 0xff3a4543, 0xff8e9c98, 0xff56625f, 0xff29322f, 0xff4b5654,
    0xff171d1c,
  ],
  day: [
    0xff8c9793, 0xffc4cdc8, 0xffffffff, 0xffd6ddd9, 0xffa8b2ae, 0xffccd4d0,
    0xff86908c,
  ],
};
const FACE: Record<Look, number[]> = {
  night: [0xffa4b1ad, 0xff5a6663, 0xff2b3331],
  day: [0xffffffff, 0xffdce2df, 0xffaab4b0],
};

/** A metal ring around the tube, from `top` down to the curve at `bottom`. */
function Metal({
  cx,
  rx,
  ry,
  top,
  bottom,
  look,
  face,
}: {
  cx: number;
  rx: number;
  ry: number;
  top: number;
  bottom: number;
  look: Look;
  /** Its top is seen too. */
  face?: boolean;
}) {
  const stops = METAL[look].map((c, i): [number, number] => [METAL_AT[i], c]);
  return (
    <>
      <Shade from={[cx - rx, 0]} to={[cx + rx, 0]} stops={stops}>
        {paint => (
          <Path
            d={`${rim(cx, rx, ry, bottom)}V${top}H${cx - rx}Z`}
            fill={paint}
          />
        )}
      </Shade>
      {face && (
        <Shade
          from={[cx - rx, top - ry]}
          to={[cx + rx, top + ry]}
          stops={spread(...FACE[look])}
        >
          {paint => <Ellipse cx={cx} cy={top} rx={rx} ry={ry} fill={paint} />}
        </Shade>
      )}
    </>
  );
}

function Front({ c, look }: { c: Tube; look: Look }) {
  const night = look === 'night';
  const ink = night ? 0xff050807 : 0xff27322e;
  const { cx, rx, ry, left, right, glass, base, cap } = c;
  const line = (d: string, colour: number, width: number) => (
    <Path d={d} fill="none" stroke={css(colour)} strokeWidth={width} />
  );
  const side = (x: number, colour: number, width: number) => (
    <Line
      x1={x}
      x2={x}
      y1={glass}
      y2={base}
      stroke={css(colour)}
      strokeWidth={width}
    />
  );
  const boltY = cap + ry + (glass - cap) / 2;
  return (
    <>
      {side(left + 0.7, alpha(WHITE, night ? 0.45 : 1), 1.2)}
      {side(right - 0.7, night ? alpha(WHITE, 0.14) : alpha(INK, 0.2), 1)}
      <Shade
        from={[0, glass + 5]}
        to={[0, base - 1]}
        stops={[
          [0, clear(WHITE)],
          [0.1, alpha(WHITE, 0.75)],
          [0.6, alpha(WHITE, 0.3)],
          [1, clear(WHITE)],
        ]}
      >
        {paint => (
          <Box
            x={left + rx * 0.4}
            y={glass + 5}
            w={3}
            h={base - glass - 6}
            r={1.5}
            fill={paint}
          />
        )}
      </Shade>
      <Shade
        from={[left + rx * 0.2, 0]}
        to={[left + rx * 0.75, 0]}
        stops={spread(clear(WHITE), alpha(WHITE, 0.12), clear(WHITE))}
      >
        {paint => (
          <Box
            x={left + rx * 0.2}
            y={glass + 3}
            w={rx * 0.55}
            h={base - glass - 3}
            fill={paint}
          />
        )}
      </Shade>
      <Box
        x={left + rx * 1.62}
        y={glass + 8}
        w={1.5}
        h={base - glass - 14}
        r={0.75}
        fill={css(alpha(WHITE, night ? 0.16 : 0.5))}
      />

      <Metal {...{ cx, rx, ry, look }} top={base} bottom={c.bottom} />
      {line(rim(cx, rx, ry, base), alpha(WHITE, night ? 0.3 : 0.9), 0.9)}
      {line(rim(cx, rx, ry, base + 1.2), alpha(ink, 0.55), 0.8)}

      <Metal {...{ cx, rx, ry, look }} top={cap} bottom={glass} face />
      {line(rim(cx, rx, ry, glass), alpha(ink, 0.8), 1.6)}
      <Ellipse
        cx={cx}
        cy={cap}
        rx={rx * 0.8}
        ry={ry * 0.8}
        fill="none"
        stroke={css(alpha(night ? WHITE : INK, 0.14))}
      />
      {line(
        rim(cx, rx - 0.6, ry - 0.3, cap, true),
        alpha(WHITE, night ? 0.45 : 1),
        0.9,
      )}

      <Metal
        {...{ cx, look }}
        rx={c.nubRx}
        ry={c.nubRy}
        top={c.nub}
        bottom={cap}
        face
      />
      <Path
        d={BOLT}
        transform={`translate(${cx + 0.6} ${boltY + 0.7})`}
        fill={css(alpha(WHITE, night ? 0.18 : 0.8))}
      />
      <Path
        d={BOLT}
        transform={`translate(${cx} ${boltY})`}
        fill={css(alpha(ink, night ? 0.75 : 0.6))}
      />
    </>
  );
}

export default function Cell({ widget, layer: l }: DrawingProps) {
  const { glowAccent } = widget.colours;
  const level = clamp(gliding(l, 'level') ?? 0, 0, 1);
  const limit = gliding(l, 'limit');
  const look = widget.theme;
  const c = shapeOf(
    place(l, 'x', 26),
    place(l, 'y', 15),
    Math.max(10, place(l, 'w', 62)),
    Math.max(40, place(l, 'h', 154)),
  );
  return (
    <>
      <Back c={c} look={look} />
      <Liquid
        c={c}
        look={look}
        colour={widget.colour(l, 'color', glowAccent) ?? glowAccent}
        level={level}
        speed={Math.abs(l.springs.level?.velocity ?? 0)}
      />
      {limit !== null && limit > 0.01 && limit < 0.99 && (
        <Limit c={c} look={look} at={limit} />
      )}
      <Front c={c} look={look} />
    </>
  );
}
