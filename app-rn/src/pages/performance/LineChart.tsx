// Shared: one or more lines over time, with the charging times shaded and every value at the touched spot.
import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import SvgLabel from '@components/charts/SvgLabel';
import { dateFormat } from '@i18n/formats';
import type { TimedPoint } from '@api/endpoints/performance';
import { shortDay, timeOfDay } from '@i18n/dateText';
import { sizes } from '@theme/sizes';
import Chart, { type Plot, type Tick } from '@components/charts/Chart';
import { areaPath, linePath } from '@components/charts/linePath';
import { usePageColors } from '@theme/colors';

export interface Series<P> {
  color: string;
  value: (point: P) => number | null | undefined;
}

interface Scale {
  min: number;
  max: number;
  ticks: Tick[];
}

const CHARGING = '#0EA5E9';

const dayNumber = (ms: number) =>
  dateFormat({ day: 'numeric', month: 'numeric' }).format(ms);

const share = (v: number, s: Scale) => (v - s.min) / (s.max - s.min || 1);

/** Lines at every step from the first one inside the scale. */
export function scaleOf(
  min: number,
  max: number,
  step: number,
  label: (v: number) => string,
): Scale {
  const scale: Scale = { min, max, ticks: [] };
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-6; v += step)
    scale.ticks.push({ at: share(v, scale), label: label(v) });
  return scale;
}

export const PERCENT = scaleOf(0, 100, 25, v => `${v}%`);

/** A note where the chart would be. */
export function NoChart({
  height,
  children,
}: {
  height: number;
  children: React.ReactNode;
}) {
  return <View style={[styles.none, { height }]}>{children}</View>;
}

export function NoChartText({ text }: { text: string }) {
  const t = usePageColors();
  return (
    <Text style={[styles.text, { color: t.outline, fontSize: sizes.fs.label }]}>
      {text}
    </Text>
  );
}

/** points, series, scale and lines must stay the same objects while the data does. */
export default function LineChart<P extends TimedPoint>({
  label,
  height,
  points,
  hours,
  series,
  scale,
  fill = false,
  warnAt,
  lines,
}: {
  label: string;
  height: number;
  /** Oldest first, at least two. */
  points: P[];
  /** The range asked for: it decides between times and days. */
  hours: number;
  series: Series<P>[];
  scale: Scale;
  /** Shades the area under the line, and writes its last value (a percentage) beside it. */
  fill?: boolean;
  /** A dashed line at this value. */
  warnAt?: { value: number; color: string };
  /** The read-out of a point; the text of the series comes first, in their order. */
  lines: (point: P) => { values: string[]; notes: string[] };
}) {
  const t = usePageColors();
  const from = points[0].t;
  // Clock corrections can leave the last point before the first one.
  const span = Math.max(1, points[points.length - 1].t - from);
  const placed = useMemo(
    () =>
      points.map(p => ({
        x: (p.t - from) / span,
        ys: series.map(s => {
          const v = s.value(p);
          return v == null ? null : share(v, scale);
        }),
      })),
    [points, from, span, series, scale],
  );
  const picks = useMemo(
    () =>
      points.map((p, i) => {
        const there = series.flatMap((s, k) => {
          const y = placed[i].ys[k];
          return y === null ? [] : [{ y, color: s.color }];
        });
        const { values, notes } = lines(p);
        return {
          x: placed[i].x,
          marks: there,
          lines: [`${shortDay(p.t)} ${timeOfDay(p.t)}`, ...values, ...notes],
          colors: [
            undefined,
            ...(there.length > 1 ? there.map(m => m.color) : []),
          ],
        };
      }),
    [points, placed, series, lines],
  );
  const charges = useMemo(() => {
    const out: { from: number; to: number }[] = [];
    let start: number | null = null;
    points.forEach((p, i) => {
      if (p.charging && start === null) start = placed[i].x;
      if (start !== null && (!p.charging || i === points.length - 1)) {
        out.push({ from: start, to: placed[i].x });
        start = null;
      }
    });
    return out;
  }, [points, placed]);
  const draw = useCallback(
    (p: Plot) => (
      <>
        {charges.map(c => (
          <Rect
            key={c.from}
            x={p.x(c.from)}
            y={p.y(1)}
            width={Math.max(1, p.x(c.to) - p.x(c.from))}
            height={p.y(0) - p.y(1)}
            fill={CHARGING}
            fillOpacity={0.1}
          />
        ))}
        {warnAt && (
          <Line
            x1={p.x(0)}
            x2={p.x(1)}
            y1={p.y(share(warnAt.value, scale))}
            y2={p.y(share(warnAt.value, scale))}
            stroke={warnAt.color}
            strokeOpacity={0.5}
            strokeDasharray="4 4"
          />
        )}
        {series.map((s, k) => {
          const line = placed
            .filter(q => q.ys[k] !== null)
            .map(q => ({ x: p.x(q.x), y: p.y(q.ys[k]!) }));
          const last = line[line.length - 1];
          return (
            <React.Fragment key={s.color}>
              {fill && (
                <>
                  <Defs>
                    <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset={0} stopColor={s.color} stopOpacity={0.25} />
                      <Stop offset={1} stopColor={s.color} stopOpacity={0.02} />
                    </LinearGradient>
                  </Defs>
                  <Path d={areaPath(line, p.y(0))} fill="url(#area)" />
                </>
              )}
              <Path
                d={linePath(line)}
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
                fill="none"
              />
              {fill && last && (
                <>
                  <Circle
                    cx={last.x}
                    cy={last.y}
                    r={8}
                    fill={s.color}
                    fillOpacity={0.25}
                  />
                  <Circle cx={last.x} cy={last.y} r={5} fill={s.color} />
                  <SvgLabel
                    x={last.x - 12}
                    y={last.y < p.y(1) + 6 ? last.y + 20 : last.y + 4}
                    fontSize={11}
                    fontWeight="700"
                    fill={t.onSurface}
                    textAnchor="end"
                  >
                    {`${Math.round(s.value(points[points.length - 1]) ?? 0)}%`}
                  </SvgLabel>
                </>
              )}
            </React.Fragment>
          );
        })}
      </>
    ),
    [charges, placed, points, series, scale, fill, warnAt, t],
  );
  const parts = hours <= 24 ? 6 : hours <= 72 ? 4 : 7;
  const mark = hours > 24 ? dayNumber : timeOfDay;
  return (
    <Chart
      label={label}
      height={height}
      left={48}
      ticks={scale.ticks}
      axis={Array.from({ length: parts + 1 }, (_, i) =>
        mark(from + (span * i) / parts),
      )}
      points={picks}
      draw={draw}
    />
  );
}

const styles = StyleSheet.create({
  none: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  text: { textAlign: 'center' },
});
