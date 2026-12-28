// Shared: the battery's health over the months.
import React, { useCallback, useMemo } from 'react';
import { Circle, Path } from 'react-native-svg';
import { shortDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import Chart, { type Plot } from '@components/charts/Chart';
import { linePath } from '@components/charts/linePath';
import { useWebTokens } from '@theme/webTokens';
import { num } from '@lib/tripFormat';

export default function HealthChart({
  trend,
}: {
  /** Two days or more. */
  trend: { day: number; soh: number }[];
}) {
  const color = useWebTokens().online;
  const from = trend[0].day;
  const to = trend[trend.length - 1].day;
  const values = trend.map(p => p.soh);
  const low = Math.floor(Math.min(...values) - 1);
  const high = Math.max(
    low + 1,
    Math.min(100, Math.ceil(Math.max(...values) + 1)),
  );
  const points = useMemo(
    () =>
      trend.map(p => ({
        x: (p.day - from) / (to - from || 1),
        y: (p.soh - low) / (high - low),
        color,
        lines: [`${num(p.soh, 1)}%`, shortDay(p.day)],
      })),
    [trend, from, to, low, high, color],
  );
  const draw = useCallback(
    (p: Plot) => {
      const line = points.map(q => ({ x: p.x(q.x), y: p.y(q.y) }));
      return (
        <>
          <Path d={linePath(line)} stroke={color} strokeWidth={2} fill="none" />
          {line.map(q => (
            <Circle key={q.x} cx={q.x} cy={q.y} r={2.5} fill={color} />
          ))}
        </>
      );
    },
    [points, color],
  );
  return (
    <Chart
      label={tr('charge.chart_soh_title')}
      height={180}
      ticks={[low, (low + high) / 2, high].map(v => ({
        at: (v - low) / (high - low),
        label: `${num(v, v % 1 ? 1 : 0)}%`,
      }))}
      axis={[shortDay(from), shortDay((from + to) / 2), shortDay(to)]}
      points={points}
      draw={draw}
    />
  );
}
