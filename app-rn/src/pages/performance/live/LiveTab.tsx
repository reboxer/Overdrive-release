// Shared: the Live tab: the last minute of processor, memory and graphics load.
import React, { useCallback, useMemo } from 'react';
import { Circle, Path } from 'react-native-svg';
import Chart, { type Plot } from '@components/charts/Chart';
import { areaPath, linePath } from '@components/charts/linePath';
import { useWebTokens } from '@theme/webTokens';
import { PERCENT } from '../LineChart';
import { useMonitor } from './liveStore';
import { ChartCard, Legend } from '../parts';
import { labelled, LINE, num, say } from '../perfText';

interface Line {
  label: string;
  color: string;
  /** One each second, the newest last. */
  values: number[];
}

function MinuteChart({
  title,
  hint,
  first,
  second,
}: {
  title: string;
  hint?: string;
  first: Line;
  second?: Line;
}) {
  const last = first.values.length - 1;
  // One by one: the caller makes new objects on every draw.
  const { values: a, color: aColor, label: aLabel } = first;
  const { values: b, color: bColor, label: bLabel } = second ?? {};
  const lines = useMemo<Line[]>(
    () => [
      { values: a, color: aColor, label: aLabel },
      ...(b ? [{ values: b, color: bColor!, label: bLabel! }] : []),
    ],
    [a, aColor, aLabel, b, bColor, bLabel],
  );
  const points = useMemo(
    () =>
      a.map((_, i) => ({
        x: i / last,
        marks: lines.map(l => ({ y: l.values[i] / 100, color: l.color })),
        lines: [
          i === last
            ? say('time_now')
            : say('time_seconds_ago', { n: last - i }),
          ...lines.map(l => labelled(l.label, `${num(l.values[i], 1)}%`)),
        ],
        colors: [undefined, ...lines.map(l => l.color)],
      })),
    [a, last, lines],
  );
  const draw = useCallback(
    (p: Plot) =>
      lines.map(l => {
        const line = l.values.map((v, i) => ({
          x: p.x(i / last),
          y: p.y(v / 100),
        }));
        return (
          <React.Fragment key={l.color}>
            <Path
              d={areaPath(line, p.y(0))}
              fill={l.color}
              fillOpacity={0.14}
            />
            <Path
              d={linePath(line)}
              stroke={l.color}
              strokeWidth={2}
              strokeLinejoin="round"
              fill="none"
            />
            <Circle cx={line[last].x} cy={line[last].y} r={4} fill={l.color} />
          </React.Fragment>
        );
      }),
    [lines, last],
  );
  return (
    <ChartCard title={title}>
      <Chart
        label={title}
        height={200}
        left={48}
        ticks={PERCENT.ticks}
        axis={[say('axis_60s'), say('axis_30s'), say('time_now')]}
        points={points}
        draw={draw}
      />
      <Legend hint={hint} items={lines} />
    </ChartCard>
  );
}

export default function LiveTab() {
  const t = useWebTokens();
  const h = useMonitor(s => s.history);
  const pair = (system: number[], app: number[]) => ({
    first: { label: say('legend_system'), color: t.primary, values: system },
    second: { label: say('legend_app'), color: t.tertiary, values: app },
  });
  return (
    <>
      <MinuteChart
        title={say('chart_cpu_history')}
        hint={say('chart_hint')}
        {...pair(h.cpuSystem, h.cpuApp)}
      />
      <MinuteChart
        title={say('chart_mem_history')}
        {...pair(h.memSystem, h.memApp)}
      />
      <MinuteChart
        title={say('chart_gpu_history')}
        first={{
          label: say('legend_gpu_load'),
          color: LINE.gpu,
          values: h.gpu,
        }}
      />
    </>
  );
}
