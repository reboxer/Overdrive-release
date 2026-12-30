// Shared: the drive's timeline slider with the speed, pedals and SoC at the picked moment.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PLACED } from '@theme/sides';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import SliderTrack from '@components/forms/SliderTrack';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { inUnit, speedUnit, type Units } from '@lib/tripFormat';
import type { Scrub } from './scrub';
import { clock, indexAt, LOW, type Drive } from './telemetry';
import { ClockIcon } from '@components/icons/lucide';

export default function TimelineSlider({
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
  const index = scrub(s => s.index);
  const s = drive.samples[index];
  const soc = drive.soc[index];
  const stats: { key: string; value: string; unit: string; color?: string }[] =
    [
      {
        key: 'speed',
        value: s.s == null ? '--' : String(Math.round(inUnit(s.s, units))),
        unit: ` ${speedUnit(units)}`,
      },
      { key: 'accel', value: String(s.a ?? 0), unit: '%' },
      { key: 'brake', value: String(s.b ?? 0), unit: '%' },
      {
        key: 'soc',
        value: soc === null ? '--' : soc.toFixed(1),
        unit: '%',
        color: LOW,
      },
    ];
  const small = { fontSize: fs.caption, color: t.onSurfaceVariant };
  return (
    <WCard icon={ClockIcon} fold="never" title={tr('trip.timeline.title')}>
      <View style={styles.stats}>
        {stats.map(x => (
          <Text
            key={x.key}
            style={[small, styles.tabular, x.color ? { color: x.color } : null]}
          >
            {tr(`trip.timeline.${x.key}`)}:{' '}
            <Text style={[styles.value, { color: x.color ?? t.onSurface }]}>
              {x.value}
            </Text>
            {x.unit}
          </Text>
        ))}
      </View>
      <SliderTrack
        value={drive.at[index]}
        min={0}
        max={drive.totalMs}
        step={drive.totalMs / Math.min(1000, drive.at.length - 1) || 1}
        label={tr('trip.timeline.title')}
        onChange={ms => scrub.getState().set(indexAt(drive, ms))}
      />
      <View style={[styles.times, PLACED]}>
        <Text style={[small, styles.tabular]}>0:00</Text>
        <Text style={[small, styles.value, { color: t.primary }]}>
          {clock(drive.at[index])}
        </Text>
        <Text style={[small, styles.tabular]}>{clock(drive.totalMs)}</Text>
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
  value: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
});
