// Shared: bars from the oldest to the newest; a touch reads one out.
import React, { useCallback, useMemo } from 'react';
import { Rect } from 'react-native-svg';
import { shortDay } from '@i18n/dateText';
import Chart, { type ChartPoint, type Plot } from '@components/charts/Chart';
import { clamp } from '@lib/values';

export interface Bar {
  time: number;
  value: number;
  color: string;
  lines: string[];
}

export default function BarChart({
  bars,
  height,
  label,
  title,
  left,
  format,
}: {
  /** At least one with a value. */
  bars: Bar[];
  height: number;
  label: string;
  /** Beside the scale. */
  title?: string;
  left?: number;
  format: (value: number) => string;
}) {
  const top = Math.max(...bars.map(b => b.value)) * 1.1;
  const points = useMemo<ChartPoint[]>(
    () => bars.map((b, i) => ({ x: (i + 0.5) / bars.length, lines: b.lines })),
    [bars],
  );
  const draw = useCallback(
    (p: Plot) => {
      const width = clamp((p.width / bars.length) * 0.6, 3, 28);
      return bars.map((b, i) => {
        const y = p.y(b.value / top);
        return (
          <Rect
            key={i}
            x={p.x((i + 0.5) / bars.length) - width / 2}
            y={y}
            width={width}
            height={Math.max(1, p.y(0) - y)}
            rx={3}
            fill={b.color}
          />
        );
      });
    },
    [bars, top],
  );
  const ticks = [0, 0.5, 1].map(at => ({ at, label: format(at * top) }));
  const day = (i: number) => shortDay(bars[i].time);
  const last = bars.length - 1;
  return (
    <Chart
      cursor={false}
      label={label}
      height={height}
      left={left}
      title={title}
      ticks={ticks}
      axis={
        last > 0
          ? [day(0), last > 1 ? day(last >> 1) : '', day(last)]
          : [day(0), '', '']
      }
      points={points}
      draw={draw}
    />
  );
}
