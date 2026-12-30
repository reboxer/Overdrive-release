// Shared: speed, pedals and SoC over the drive (trips.js renderTimeline). A touch picks the moment.
import React, { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useChartTouch } from '@components/charts/useChartTouch';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { inUnit, speedUnit, type Units } from '@lib/tripFormat';
import { clamp } from '@lib/values';
import type { Scrub } from './scrub';
import { clock, indexAt, pedalShare, type Drive } from './telemetry';
import { PLACED, READING } from '@theme/sides';
import { ActivityIcon } from '@components/icons/lucide';
const PAD = { top: 10, right: 40, bottom: 25, left: 50 };
const ACCEL = '#0EA5E9';
const BRAKE = '#EF4444';
const SOC = '#F59E0B';
/** More points than this can't be told apart at the chart's width. */
const MAX_POINTS = 900;

interface PlotProps {
  drive: Drive;
  units: Units;
  width: number;
  height: number;
}

const Plot = memo(function ChartPlot({
  drive,
  units,
  width,
  height,
}: PlotProps) {
  const t = usePageColors();
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  const { samples, at, soc, totalMs } = drive;
  const plot = useMemo(() => {
    const top = Math.max(
      10,
      samples.reduce((m, s) => Math.max(m, inUnit(s.s || 0, units)), 0),
    );
    const step = Math.max(1, Math.floor(samples.length / MAX_POINTS));
    const y = (share: number) => PAD.top + h - share * h;
    const known = soc.filter((v): v is number => v !== null);
    const [socLow, socHigh] = ends(known);
    const socMin = Math.max(0, socLow - 5);
    const socMax = Math.min(100, socHigh + 5);
    const socY = (v: number) =>
      y(clamp((v - socMin) / (socMax - socMin || 1), 0, 1));
    let speed = '';
    let accel = '';
    let brake = '';
    let charge = '';
    let drawn = false;
    for (let i = 0; i < samples.length; i += step) {
      // The strongest pedal within the step, so short stabs stay visible.
      let a = 0;
      let b = 0;
      for (let j = i; j < Math.min(samples.length, i + step); j++) {
        a = Math.max(a, samples[j].a || 0);
        b = Math.max(b, samples[j].b || 0);
      }
      const x = (PAD.left + (at[i] / (totalMs || 1)) * w).toFixed(1);
      const v = y(inUnit(samples[i].s || 0, units) / top).toFixed(1);
      speed += `${i ? 'L' : 'M'}${x} ${v}`;
      accel += `L${x} ${y(Math.min(1, a / 100)).toFixed(1)}`;
      brake += `L${x} ${y(Math.min(1, b / 100)).toFixed(1)}`;
      const level = soc[i];
      if (level !== null)
        charge += `${drawn ? 'L' : 'M'}${x} ${socY(level).toFixed(1)}`;
      drawn = level !== null;
    }
    const area = (line: string) =>
      `M${PAD.left} ${y(0)}${line}L${PAD.left + w} ${y(0)}Z`;
    return {
      top,
      speed,
      accel: area(accel),
      brake: area(brake),
      charge,
      socEnds: known.length
        ? [known[0], known[known.length - 1]].map(v => ({ v, y: socY(v) }))
        : [],
    };
  }, [samples, at, soc, totalMs, units, w, h]);
  const minutes = totalMs / 60000;
  return (
    <Svg width={width} height={height}>
      {[0, 1, 2, 3, 4].map(i => {
        const y = PAD.top + (h * i) / 4;
        return (
          <React.Fragment key={i}>
            <Line
              x1={PAD.left}
              x2={PAD.left + w}
              y1={y}
              y2={y}
              stroke={t.hairline}
              strokeWidth={1}
            />
            <SvgText
              x={PAD.left - 8}
              y={y + 4}
              fontSize={11}
              fill={t.onSurfaceVariant}
              textAnchor="end"
            >
              {String(Math.round(plot.top * (1 - i / 4)))}
            </SvgText>
          </React.Fragment>
        );
      })}
      <Path d={plot.accel} fill={ACCEL} fillOpacity={0.15} />
      <Path d={plot.brake} fill={BRAKE} fillOpacity={0.2} />
      <Path d={plot.speed} stroke={t.primary} strokeWidth={1.5} fill="none" />
      {plot.charge !== '' && (
        <Path
          d={plot.charge}
          stroke={SOC}
          strokeOpacity={0.6}
          strokeWidth={1.5}
          strokeDasharray="4,3"
          fill="none"
        />
      )}
      {plot.socEnds.map((p, i) => (
        <SvgText
          key={i}
          x={i ? PAD.left + w + 4 : PAD.left + 4}
          y={Math.max(12, p.y + (i ? 4 : -5))}
          fontSize={11}
          fill={SOC}
        >
          {`${Math.round(p.v)}%`}
        </SvgText>
      ))}
      {[0, 0.5, 1].map(f => (
        <SvgText
          key={f}
          x={PAD.left + w * f}
          y={height - 6}
          fontSize={11}
          fill={t.onSurfaceVariant}
          textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}
        >
          {`${Math.round(minutes * f)} min`}
        </SvgText>
      ))}
    </Svg>
  );
});

/** The lowest and highest value; Math.min(...list) would run out of stack on a long drive. */
function ends(list: number[]): [number, number] {
  if (!list.length) return [0, 0];
  let lo = list[0];
  let hi = list[0];
  for (const v of list) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

/** The picked moment: a line through the chart and a small read-out beside it. */
function Scrubber({
  drive,
  units,
  width,
  height,
  scrub,
}: PlotProps & { scrub: Scrub }) {
  const t = usePageColors();
  const index = scrub(s => s.index);
  // Nothing picked yet: the read-out would only hide the start of the chart.
  if (index === 0) return null;
  const s = drive.samples[index];
  const soc = drive.soc[index];
  const w = width - PAD.left - PAD.right;
  const x = PAD.left + (drive.at[index] / (drive.totalMs || 1)) * w;
  const speed = Math.round(inUnit(s.s || 0, units));
  const rows = [
    `${tr('trip.timeline.speed')} ${speed} ${speedUnit(units)}`,
    `${tr('trip.timeline.accel')} ${s.a ?? 0}%`,
    `${tr('trip.timeline.brake')} ${s.b ?? 0}%`,
  ];
  if (soc !== null) rows.push(`${tr('trip.timeline.soc')} ${soc.toFixed(1)}%`);
  return (
    <View style={StyleSheet.absoluteFill}>
      <View
        style={[
          styles.cursor,
          {
            left: x,
            height: height - PAD.top - PAD.bottom,
            backgroundColor: t.onSurfaceVariant,
          },
        ]}
      />
      <View
        style={[
          styles.tip,
          READING,
          { backgroundColor: t.tile, borderColor: t.outlineVariant },
          x > width / 2 ? { right: width - x + 10 } : { left: x + 10 },
        ]}
      >
        <Text style={[styles.tipHead, { color: t.primary }]}>
          {clock(drive.at[index])}
        </Text>
        {rows.map(r => (
          <Text key={r} style={[styles.tipRow, { color: t.onSurface }]}>
            {r}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function SpeedPedalChart({
  drive,
  scrub,
  units,
}: {
  drive: Drive;
  scrub: Scrub;
  units: Units;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const height = useCompact() ? 160 : 220;
  const [width, setWidth] = useState(0);
  const share = useMemo(() => pedalShare(drive), [drive]);
  const touch = useChartTouch(x => {
    const w = width - PAD.left - PAD.right;
    if (w <= 0) return;
    const f = clamp((x - PAD.left) / w, 0, 1);
    scrub.getState().set(indexAt(drive, f * drive.totalMs));
  });
  const legend: { key: string; mark: object }[] = [
    { key: 'speed', mark: { height: 3, backgroundColor: t.primary } },
    {
      key: 'accel',
      mark: { height: 8, backgroundColor: ACCEL, opacity: 0.3 },
    },
    {
      key: 'brake',
      mark: { height: 8, backgroundColor: BRAKE, opacity: 0.3 },
    },
  ];
  if (drive.soc.some(v => v !== null))
    legend.push({
      key: 'soc',
      mark: { height: 2, backgroundColor: SOC, opacity: 0.6 },
    });
  const shares: [string, number, string][] = [
    ['accelerating', share.accelerating, t.onSurface],
    ['coasting', share.coasting, t.tertiary],
    ['braking', share.braking, t.bad],
  ];
  return (
    <WCard
      icon={ActivityIcon}
      fold="never"
      title={tr('trip.timeline.speed_pedal_title')}
    >
      <View style={styles.legend}>
        {legend.map(l => (
          <View key={l.key} style={styles.key}>
            <View style={[styles.mark, l.mark]} />
            <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
              {tr(`trip.timeline.legend_${l.key}`)}
            </Text>
          </View>
        ))}
      </View>
      <View
        {...touch}
        style={[PLACED, { height }]}
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && (
          <View pointerEvents="none">
            <Plot drive={drive} units={units} width={width} height={height} />
            <Scrubber
              drive={drive}
              units={units}
              width={width}
              height={height}
              scrub={scrub}
            />
          </View>
        )}
      </View>
      <View style={[styles.shares, { borderTopColor: t.hairline }]}>
        {shares.map(([key, value, color]) => (
          <View key={key} style={styles.share}>
            <Text style={[styles.shareValue, { color, fontSize: fs.body }]}>
              {value}%
            </Text>
            <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
              {tr(`trip.timeline.${key}`)}
            </Text>
          </View>
        ))}
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 4,
    marginBottom: 8,
  },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mark: { width: 12, borderRadius: 2 },
  cursor: { position: 'absolute', top: PAD.top, width: 1 },
  tip: {
    position: 'absolute',
    top: PAD.top,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tipHead: { fontSize: 12, fontWeight: '700' },
  tipRow: { fontSize: 12, fontVariant: ['tabular-nums'] },
  shares: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  share: { alignItems: 'center' },
  shareValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
