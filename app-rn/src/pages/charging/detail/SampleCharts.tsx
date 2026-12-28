// Shared: a charge's power with the battery level, and its cell temperatures, over time.
import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Path } from 'react-native-svg';
import type { ChargingSample } from '@api/endpoints/charging';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import Chart, { type ChartPoint, type Plot } from '@components/charts/Chart';
import { areaPath, linePath } from '@components/charts/linePath';
import { useWebTokens } from '@theme/webTokens';
import { kw } from '../chargingFormat';

const HEIGHT = 220;
const SOC = '#F59E0B';
const SOC_TICKS = [0, 50, 100].map(v => ({ at: v / 100, label: `${v}%` }));

const clocks = (from: number, to: number): [string, string, string] => [
  timeOfDay(from),
  timeOfDay((from + to) / 2),
  timeOfDay(to),
];

/** Enough of a curve to draw. */
export const hasPower = (samples: ChargingSample[]) =>
  samples.filter(s => s.power != null || s.soc != null).length > 1;

export function PowerChart({ samples }: { samples: ChargingSample[] }) {
  const t = useWebTokens();
  const from = samples[0].t;
  const to = samples[samples.length - 1].t;
  const top =
    Math.ceil(Math.max(1, ...samples.map(s => s.power ?? 0)) / 10) * 10;
  const points = useMemo<ChartPoint[]>(
    () =>
      samples.map(s => ({
        x: (s.t - from) / (to - from || 1),
        y: s.power == null ? undefined : s.power / top,
        color: t.primary,
        lines: [
          ...(s.power == null ? [] : [kw(s.power)]),
          ...(s.soc == null ? [] : [`${Math.round(s.soc)}%`]),
          timeOfDay(s.t),
        ],
      })),
    [samples, from, to, top, t.primary],
  );
  const draw = useCallback(
    (p: Plot) => {
      const power = points.map(q => ({
        x: p.x(q.x),
        y: q.y === undefined ? null : p.y(q.y),
      }));
      // The level is known on its own: a missing reading does not break its line.
      const soc = samples.flatMap((s, i) =>
        s.soc == null ? [] : [{ x: p.x(points[i].x), y: p.y(s.soc / 100) }],
      );
      return (
        <>
          <Path
            d={areaPath(power, p.y(0))}
            fill={t.primary}
            fillOpacity={0.14}
          />
          <Path
            d={linePath(power)}
            stroke={t.primary}
            strokeWidth={2}
            fill="none"
          />
          <Path
            d={linePath(soc)}
            stroke={SOC}
            strokeOpacity={0.85}
            strokeWidth={1.6}
            strokeDasharray="6,4"
            fill="none"
          />
        </>
      );
    },
    [points, samples, t.primary],
  );
  const caption = { color: t.onSurfaceVariant, fontSize: sizes.fs.caption };
  return (
    <>
      <View style={styles.legend}>
        <View style={[styles.mark, { backgroundColor: t.primary }]} />
        <Text style={caption}>{tr('charge.legend_power')}</Text>
        <View style={[styles.dashes]}>
          <View style={styles.dash} />
          <View style={styles.dash} />
        </View>
        <Text style={caption}>{tr('charge.legend_soc')}</Text>
      </View>
      <Chart
        label={tr('charge.chart_power_title')}
        height={HEIGHT}
        ticks={[0, 0.25, 0.5, 0.75, 1].map(at => ({
          at,
          label: String(at * top),
        }))}
        endTicks={SOC_TICKS}
        axis={clocks(from, to)}
        points={points}
        draw={draw}
      />
    </>
  );
}

interface Warmth {
  t: number;
  mid: number;
  high: number;
  low: number;
}

/** Some cars send only one of the three: each stands in for the others. */
export function warmthOf(samples: ChargingSample[]): Warmth[] {
  return samples.flatMap(({ t, temp, tempHigh, tempLow }) => {
    const both =
      tempHigh != null && tempLow != null ? (tempHigh + tempLow) / 2 : null;
    const mid = temp ?? both ?? tempHigh ?? tempLow;
    if (mid == null) return [];
    const ends = [tempHigh ?? mid, tempLow ?? mid, mid];
    return [{ t, mid, high: Math.max(...ends), low: Math.min(...ends) }];
  });
}

export function TemperatureChart({
  warmth,
}: {
  /** Two or more. */
  warmth: Warmth[];
}) {
  const from = warmth[0].t;
  const to = warmth[warmth.length - 1].t;
  const least = Math.min(...warmth.map(w => w.low));
  const most = Math.max(...warmth.map(w => w.high));
  // A nearly flat line would otherwise look like a mountain range.
  const spare = most - least < 4 ? 2 : 0;
  const low = least - spare;
  const span = most + spare - low;
  const points = useMemo<ChartPoint[]>(
    () =>
      warmth.map(w => ({
        x: (w.t - from) / (to - from || 1),
        y: (w.mid - low) / span,
        color: SOC,
        lines: [
          tr('charge.temp_avg_tip', { temp: Math.round(w.mid) }),
          ...(w.high === w.low
            ? []
            : [`${Math.round(w.low)}–${Math.round(w.high)}°`]),
          timeOfDay(w.t),
        ],
      })),
    [warmth, from, to, low, span],
  );
  const draw = useCallback(
    (p: Plot) => {
      const edge = (key: 'high' | 'low') =>
        warmth.map(
          (w, i) =>
            `${p.x(points[i].x).toFixed(1)} ${p
              .y((w[key] - low) / span)
              .toFixed(1)}`,
        );
      return (
        <>
          <Path
            d={`M${[...edge('high'), ...edge('low').reverse()].join('L')}Z`}
            fill={SOC}
            fillOpacity={0.16}
          />
          <Path
            d={linePath(points.map(q => ({ x: p.x(q.x), y: p.y(q.y!) })))}
            stroke={SOC}
            strokeWidth={2}
            fill="none"
          />
        </>
      );
    },
    [warmth, points, low, span],
  );
  return (
    <Chart
      label={tr('charge.chart_temp_title')}
      height={HEIGHT}
      ticks={[0, 0.5, 1].map(at => ({
        at,
        label: `${Math.round(low + at * span)}°`,
      }))}
      axis={clocks(from, to)}
      points={points}
      draw={draw}
    />
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mark: { width: 14, height: 3, borderRadius: 2 },
  dashes: { flexDirection: 'row', gap: 3, marginStart: 10 },
  dash: { width: 6, height: 2, backgroundColor: SOC },
});
