// Shared: how much of the drive went at each speed (trips.js renderSpeedHistogram).
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Trip } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { inUnit, speedUnit, type Units } from '@lib/tripFormat';
import { HIGH, LOW, NORMAL, type Drive } from './telemetry';
import { END } from '@theme/sides';

const ICON =
  '<rect x="3" y="12" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="12" rx="1"/><rect x="17" y="4" width="4" height="16" rx="1"/>';
const STEP = 10;
/** Everything from here up shares the last bar. */
const TOP = 140;

const barColor = (from: number) =>
  from < 40 ? LOW : from > 80 ? HIGH : NORMAL;

export default function SpeedHistogram({
  trip,
  drive,
  units,
}: {
  trip: Trip;
  drive: Drive;
  units: Units;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const data = useMemo(() => {
    const speeds = drive.samples.map(s => s.s || 0);
    const counts = new Array<number>(TOP / STEP + 1).fill(0);
    speeds.forEach(v => counts[Math.min(TOP / STEP, Math.floor(v / STEP))]++);
    // Standing still counts in the bars, not in the low / high shares.
    const moving = speeds.filter(v => v > 0);
    const share = (f: (v: number) => boolean) =>
      moving.length
        ? Math.round((moving.filter(f).length / moving.length) * 100)
        : 0;
    return {
      bars: counts
        .map((count, i) => ({ from: i * STEP, count }))
        .filter(b => b.count > 0),
      peak: Math.max(...counts),
      total: speeds.length,
      low: share(v => v < 40),
      high: share(v => v > 80),
    };
  }, [drive]);
  const show = (kmh: number) => Math.round(inUnit(kmh, units));
  const unit = speedUnit(units);
  const keys: [string, string][] = units.mi
    ? [
        [LOW, `<${show(40)} mph`],
        [NORMAL, `${show(40)}–${show(80)} mph`],
        [HIGH, `>${show(80)} mph`],
      ]
    : [
        [LOW, tr('trip.speed_dist.low')],
        [NORMAL, tr('trip.speed_dist.normal')],
        [HIGH, tr('trip.speed_dist.high')],
      ];
  const facts: [string, string][] = [
    ['trip.speed_hist_avg', `${show(trip.avgSpeedKmh || 0)} ${unit}`],
    ['trip.speed_hist_max', `${show(trip.maxSpeedKmh || 0)} ${unit}`],
    ['trip.speed_hist_low', `${data.low}%`],
    ['trip.speed_hist_high', `${data.high}%`],
  ];
  const caption = { color: t.onSurfaceVariant, fontSize: fs.caption };
  return (
    <WCard icon={ICON} fold="never" title={tr('trip.speed_dist.title')}>
      {data.bars.map(b => (
        <View key={b.from} style={styles.line}>
          <Text numberOfLines={1} style={[caption, styles.label]}>
            {b.from >= TOP
              ? `${show(TOP)}+`
              : `${show(b.from)}-${show(b.from + STEP)}`}{' '}
            {unit}
          </Text>
          <View style={styles.track}>
            <View
              style={[
                styles.bar,
                {
                  width: `${(b.count / data.peak) * 100}%`,
                  backgroundColor: barColor(b.from),
                },
              ]}
            />
          </View>
          <Text style={[caption, styles.pct]}>
            {Math.round((b.count / data.total) * 100)}%
          </Text>
        </View>
      ))}
      <View style={styles.row}>
        {keys.map(([color, label]) => (
          <View key={color} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={caption}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.facts}>
        {facts.map(([key, value]) => (
          <View key={key} style={[styles.fact, { backgroundColor: t.well }]}>
            <Text style={caption}>
              {tr(key)}{' '}
              <Text style={[styles.factValue, { color: t.onSurface }]}>
                {value}
              </Text>
            </Text>
          </View>
        ))}
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  label: {
    width: 104,
    paddingEnd: 8,
    textAlign: END,
    fontVariant: ['tabular-nums'],
  },
  track: { flex: 1 },
  bar: { height: 16, minWidth: 4, borderRadius: 3, opacity: 0.75 },
  pct: { width: 44, paddingStart: 8, fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 4,
    marginTop: 10,
  },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  fact: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 },
  factValue: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
