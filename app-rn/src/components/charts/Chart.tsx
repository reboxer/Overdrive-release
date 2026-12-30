// Shared: the frame of the small charts: grid, axis labels, and the value at the touched spot. What is drawn
// inside comes from the caller, placed by shares of the plot (0 to 1, from the left and from the bottom).
import React, { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import SvgLabel from './SvgLabel';
import { usePageColors } from '@theme/colors';
import { useChartTouch } from './useChartTouch';
import { PLACED, READING } from '@theme/sides';

export interface Plot {
  width: number;
  /** Where a share lies, in the chart's pixels. */
  x: (share: number) => number;
  y: (share: number) => number;
}

export interface Tick {
  at: number;
  label: string;
}

export interface ChartPoint {
  x: number;
  /** The marker's height; none without it. */
  y?: number;
  color?: string;
  /** Several markers instead, one for each line drawn there. */
  marks?: { y: number; color: string }[];
  /** The read-out, its value first. */
  lines: string[];
  /** A coloured dot before a line of the read-out. */
  colors?: (string | undefined)[];
}

interface FrameProps {
  height: number;
  ticks: Tick[];
  /** A second scale at the end. */
  endTicks?: Tick[];
  /** Under the plot, evenly apart from its start to its end; fewer of them when there is no room. */
  axis: string[];
  /** Turned text beside the scale. */
  title?: string;
  left?: number;
  draw: (plot: Plot) => React.ReactNode;
}

const TOP = 14;
const BOTTOM = 24;
const FONT = 11;

const plotOf = ({
  width,
  height,
  left = 40,
  endTicks,
}: Pick<FrameProps, 'height' | 'left' | 'endTicks'> & {
  width: number;
}): Plot => {
  const w = Math.max(0, width - left - (endTicks ? 40 : 12));
  const h = height - TOP - BOTTOM;
  return {
    width: w,
    x: share => left + share * w,
    y: share => TOP + (1 - share) * h,
  };
};

const Frame = memo(function ChartFrame({
  width,
  ...p
}: FrameProps & { width: number }) {
  const t = usePageColors();
  const plot = plotOf({ ...p, width });
  const text = { fontSize: FONT, fill: t.onSurfaceVariant };
  const middle = (plot.y(0) + plot.y(1)) / 2;
  const last = p.axis.length - 1;
  const room = Math.max(...p.axis.map(label => label.length)) * 7 + 12;
  let step = 1;
  while (step < last && (last % step || (plot.width / last) * step < room))
    step++;
  return (
    <Svg width={width} height={p.height}>
      {p.ticks.map(k => (
        <React.Fragment key={k.at}>
          <Line
            x1={plot.x(0)}
            x2={plot.x(1)}
            y1={plot.y(k.at)}
            y2={plot.y(k.at)}
            stroke={t.hairline}
            strokeWidth={1}
          />
          <SvgLabel
            {...text}
            x={plot.x(0) - 6}
            y={plot.y(k.at) + 4}
            textAnchor="end"
          >
            {k.label}
          </SvgLabel>
        </React.Fragment>
      ))}
      {p.endTicks?.map(k => (
        <SvgLabel
          {...text}
          key={k.at}
          x={plot.x(1) + 6}
          y={plot.y(k.at) + 4}
          textAnchor="start"
        >
          {k.label}
        </SvgLabel>
      ))}
      {p.draw(plot)}
      {p.axis.map(
        (label, i) =>
          i % step === 0 && (
            <SvgLabel
              {...text}
              key={i}
              x={plot.x(i / last)}
              y={p.height - 6}
              textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
            >
              {label}
            </SvgLabel>
          ),
      )}
      {p.title && (
        <SvgLabel
          {...text}
          x={10}
          y={middle}
          transform={`rotate(-90 10 ${middle})`}
          textAnchor="middle"
        >
          {p.title}
        </SvgLabel>
      )}
    </Svg>
  );
});

/** draw must stay the same function while the data does: the drawing is kept while a value is picked. */
export default function Chart({
  points,
  cursor = true,
  label,
  ...frame
}: FrameProps & {
  points: ChartPoint[];
  /** A line through the picked spot (bars need none). */
  cursor?: boolean;
  /** For screen readers. */
  label: string;
}) {
  const t = usePageColors();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const plot = plotOf({ ...frame, width });
  const touch = useChartTouch(
    px => {
      if (!points.length || !plot.width) return;
      const share = (px - plot.x(0)) / plot.width;
      let best = 0;
      points.forEach((p, i) => {
        if (Math.abs(p.x - share) < Math.abs(points[best].x - share)) best = i;
      });
      setPicked(best);
    },
    () => setPicked(null),
  );
  const p = picked === null ? undefined : points[picked];
  const x = p ? plot.x(p.x) : 0;
  return (
    <View
      {...touch}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[PLACED, { height: frame.height }]}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <View pointerEvents="none">
          <Frame {...frame} width={width} />
          {p && (
            <View style={StyleSheet.absoluteFill}>
              {cursor && (
                <View
                  style={[
                    styles.cursor,
                    {
                      left: x,
                      height: frame.height - TOP - BOTTOM,
                      backgroundColor: t.onSurfaceVariant,
                    },
                  ]}
                />
              )}
              {(
                p.marks ??
                (p.y !== undefined ? [{ y: p.y, color: p.color }] : [])
              ).map((m, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      left: x - 5,
                      top: plot.y(m.y) - 5,
                      backgroundColor: m.color,
                      borderColor: t.tile,
                    },
                  ]}
                />
              ))}
              <View
                style={[
                  styles.tip,
                  READING,
                  { backgroundColor: t.tile, borderColor: t.outlineVariant },
                  x > width / 2 ? { right: width - x + 10 } : { left: x + 10 },
                ]}
              >
                {p.lines.map((line, i) => (
                  <Text
                    key={i}
                    style={[
                      styles.line,
                      i === 0 && styles.first,
                      { color: i === 0 ? t.onSurface : t.onSurfaceVariant },
                    ]}
                  >
                    {p.colors?.[i] && (
                      <Text style={{ color: p.colors[i] }}>● </Text>
                    )}
                    {line}
                  </Text>
                ))}
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cursor: { position: 'absolute', top: TOP, width: 1, opacity: 0.6 },
  dot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  tip: {
    position: 'absolute',
    top: TOP,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  line: { fontSize: 12, fontVariant: ['tabular-nums'] },
  first: { fontWeight: '700' },
});
