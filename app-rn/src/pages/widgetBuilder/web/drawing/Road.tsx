// Browser: the road ahead with a hazard on it and its signs, larger as it nears. On the car this is the RoadSense
// widget's own drawing (GlassRoad).
import React from 'react';
import { Ellipse, G, Line, Path } from 'react-native-svg';
import { clamp } from '@lib/values';
import { alpha, clear, css, fade, parseColour } from '../engine/colour';
import { num, truthy } from '../engine/values';
import { severityOf } from '../engine/widget';
import Crop from './Crop';
import { wave } from './gauges';
import { gliding, Glow, Shade, spread, type DrawingProps } from './paint';

/** The road's far end and its near edges. */
const FAR = { x: 190, y: 46 };
const NEAR = { left: 88, right: 250, y: 184 };
const HORIZON = 45;
/** From this many metres it grows. */
const IN_VIEW = 500;
/** How far down the road the dashes start. */
const DASHES = [0.1, 0.2, 0.33, 0.5, 0.72, 0.97];
/** The seconds between two flashes of a serious one. */
const FLASH = 1.1;

/** The middle of the road, `k` of the way from the horizon to the car. */
const middle = (k: number) => ({
  x: FAR.x - 19 * k,
  y: FAR.y + (NEAR.y - FAR.y) * k,
});

const BUMP = 0;
const POTHOLE = 1;
/** What a sign shows, by kind of hazard: a bump, a pothole, a rough road; anything else is a "!". */
const PICTURES: Record<number, string> = {
  [BUMP]: 'M-23 9 H-14 C-8 9 -6 -9 0 -9 C6 -9 8 9 14 9 H23 V14 H-23 Z',
  [POTHOLE]:
    'M-23 7 H-11 L-8 15 H8 L11 7 H23 V12 H14 L11 20 H-11 L-14 12 H-23 Z M0 -8 A9 9 0 1 1 -0.01 -8 Z M0 -3 A3.4 3.4 0 1 0 0.01 -3 Z',
  3: 'M-23 9 C-20 9 -19 -5 -12.5 -5 C-6 -5 -6 9 0 9 C6 9 6 -5 12.5 -5 C19 -5 20 9 23 9 V14 H-23 Z',
};
const EXCLAMATION =
  'M-3.2 -14 H3.2 L2.2 6 H-2.2 Z M0 9.5 A3.4 3.4 0 1 1 -0.01 9.5 Z';

const YELLOW = '#F6C343';
const INK = '#111111';

/** A yellow diamond in the US, a triangle elsewhere. */
function Sign({
  x,
  y,
  size,
  region,
  kind,
}: {
  x: number;
  y: number;
  size: number;
  region: unknown;
  kind: number | null;
}) {
  const r = size / 2;
  const [d, fill, stroke, width] =
    region === 'us'
      ? [`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`, YELLOW, INK, 0.07]
      : [
          `M0 ${-r * 0.95}L${r} ${r * 0.62}H${-r}Z`,
          ...(region === 'cn' ? [YELLOW, INK] : ['#FFFFFF', '#D7262E']),
          0.12,
        ];
  return (
    <G transform={`translate(${x} ${y})`}>
      <Path
        d={String(d)}
        fill={String(fill)}
        stroke={String(stroke)}
        strokeWidth={size * Number(width)}
        strokeLinejoin="round"
      />
      <Path
        d={PICTURES[kind ?? -1] ?? EXCLAMATION}
        fill={INK}
        fillRule="evenodd"
        transform={`translate(0 ${size * 0.06}) scale(${size / 92})`}
      />
    </G>
  );
}

function Tarmac({ text, night }: { text: number; night: boolean }) {
  const [far, near] = night ? ['#3A4240', '#222827'] : ['#D2D9D5', '#BAC4BF'];
  const verge = night ? 0xffffffff : 0xff0b281e;
  const edges = `M${NEAR.left} ${NEAR.y}L${FAR.x} ${FAR.y}L${NEAR.right} ${NEAR.y}`;
  return (
    <>
      <Line
        x1={60}
        x2={276}
        y1={HORIZON}
        y2={HORIZON}
        stroke={css(fade(text, 0.16))}
        strokeWidth={1}
      />
      <Shade
        from={[0, HORIZON]}
        to={[0, NEAR.y]}
        stops={spread(clear(verge), alpha(verge, night ? 0.05 : 0.06))}
      >
        {paint => (
          <Path
            d={`M60 120L${FAR.x} ${FAR.y}L${NEAR.left} ${NEAR.y}H60Z`}
            fill={paint}
          />
        )}
      </Shade>
      <Shade
        from={[0, FAR.y]}
        to={[0, NEAR.y]}
        stops={spread(parseColour(far) ?? 0, parseColour(near) ?? 0)}
      >
        {paint => <Path d={`${edges}Z`} fill={paint} />}
      </Shade>
      <Path
        d={edges}
        fill="none"
        stroke={css(fade(text, night ? 0.5 : 0.45))}
        strokeWidth={1.4}
      />
      {DASHES.map(k => {
        const from = middle(k);
        const to = middle(Math.min(1, k + 0.035 + 0.06 * k));
        return (
          <Line
            key={k}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={css(fade(text, night ? 0.55 : 0.5))}
            strokeWidth={0.8 + 2.4 * k}
          />
        );
      })}
    </>
  );
}

export default function Road({ widget, layer: l }: DrawingProps) {
  const { vals } = l;
  // A clear road draws nothing.
  if (!truthy(vals.ahead)) return null;
  const { glowWarn, glowDanger, text } = widget.colours;
  const night = widget.theme === 'night';
  const severity = severityOf(vals.severity);
  const kind = num(vals.hazard);
  const count = clamp(Math.round(num(vals.count) ?? 1), 1, 4);
  const near = clamp(1 - (gliding(l, 'distance') ?? 0) / IN_VIEW, 0, 1);
  const hot = severity >= 3 ? glowDanger : glowWarn;
  const k = 0.2 + 0.6 * near;
  const { x, y } = middle(k);
  const half = 81 * k;
  const flash =
    severity >= 3 && widget.allows('urgent')
      ? 0.5 + 0.5 * wave(widget.seconds / FLASH)
      : 0.5;
  // One for each hazard in a row, the nearest in front.
  const signs = Array.from({ length: count }, (_, i) => {
    const close = Math.max(0, near - i * 0.22);
    return {
      i,
      size: (24 + 19 * close) * (1 - i * 0.12),
      x: 151 - 36 * close + i * 13,
      y: 56 + 24 * close - i * 11,
    };
  }).reverse();
  return (
    <Crop layer={l}>
      {/* Keeping right mirrors the scene, as in the car. */}
      <G
        transform={
          vals.side === 'right' ? 'translate(400 0) scale(-1 1)' : undefined
        }
      >
        <Tarmac text={text} night={night} />
        {kind === POTHOLE && (
          <Ellipse
            cx={x - 4 * k}
            cy={y - 5}
            rx={9 * k + 3}
            ry={2.4 * k + 1.4}
            fill={night ? '#050807' : '#1B2421'}
          />
        )}
        {kind === BUMP && (
          <Line
            x1={x - half * 0.95}
            x2={x + half * 0.95}
            y1={y - 6}
            y2={y - 6}
            stroke={css(glowWarn)}
            strokeWidth={1.2 + 2 * k}
            strokeDasharray={[5 * k + 2, 4 * k + 2]}
          />
        )}
        {Array.from({ length: severity }, (_, i) => {
          const top = y + i * (4 + 7 * k);
          const [w, down] = [half * 0.55, 4 + 3 * k];
          return (
            <Path
              key={i}
              d={`M${x - w} ${top + down}L${x} ${top}L${x + w} ${top + down}`}
              fill="none"
              stroke={css(hot)}
              strokeWidth={1.4 + 2.2 * k}
            />
          );
        })}
        {signs.map(s => (
          <React.Fragment key={s.i}>
            {s.i === 0 && (
              <Glow
                cx={s.x}
                cy={s.y}
                rx={s.size * 1.25}
                stops={[
                  [
                    2 / (s.size * 1.25),
                    alpha(hot, (night ? 0.42 : 0.3) + 0.25 * flash),
                  ],
                  [1, clear(hot)],
                ]}
              />
            )}
            <Line
              x1={s.x}
              x2={s.x}
              y1={s.y + s.size * 0.36}
              y2={s.y + s.size * 0.95}
              stroke={night ? '#8E9C98' : '#86908C'}
              strokeWidth={1.6 * (s.size / 43)}
            />
            <Sign {...s} region={vals.region} kind={kind} />
          </React.Fragment>
        ))}
      </G>
    </Crop>
  );
}
