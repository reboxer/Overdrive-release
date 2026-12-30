// Shared: launches, coast-to-brake moments and pedal smoothness (trips.js renderMicroMoments).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { num } from '@lib/tripFormat';
import {
  ChartColumnIcon,
  ClockIcon,
  HourglassIcon,
  OctagonMinusIcon,
  RocketIcon,
} from '@components/icons/lucide';

const ICONS: Record<string, LineArt> = {
  launch_events: RocketIcon,
  coast_brake_events: OctagonMinusIcon,
  avg_coast_gap: HourglassIcon,
  pedal_smoothness: ChartColumnIcon,
};

/** The daemon writes launches and smoothnessWindows; the classic page looks for the names after them. */
interface Moments {
  launches?: unknown[];
  launchProfiles?: unknown[];
  coastBrakeEvents?: { coastGapMs?: number }[];
  smoothnessWindows?: { stdDev?: number }[];
  pedalSmoothnessWindows?: { stdDev?: number }[];
}

const average = (list: number[]) =>
  list.reduce((a, b) => a + b, 0) / list.length;

function read(json?: string): [string, string][] {
  let m: Moments | null = null;
  try {
    m = json ? (JSON.parse(json) as Moments) : null;
  } catch {
    m = null;
  }
  if (!m) return [];
  const out: [string, string][] = [];
  const launches = m.launches ?? m.launchProfiles;
  if (launches) out.push(['launch_events', String(launches.length)]);
  const coast = m.coastBrakeEvents;
  if (coast) out.push(['coast_brake_events', String(coast.length)]);
  if (coast?.length) {
    const gap = average(coast.map(e => e.coastGapMs || 0)) / 1000;
    out.push(['avg_coast_gap', `${num(gap, 1)}s`]);
  }
  const smooth = m.smoothnessWindows ?? m.pedalSmoothnessWindows;
  if (smooth?.length) {
    const sigma = average(smooth.map(w => w.stdDev || 0));
    out.push(['pedal_smoothness', num(sigma, 1)]);
  }
  return out;
}

export default function MicroMoments({ json }: { json?: string }) {
  const t = usePageColors();
  const fs = sizes.fs;
  const items = read(json);
  return (
    <WCard icon={ClockIcon} fold="never" title={tr('trip.micro.title')}>
      {items.length === 0 && (
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
          {tr('trip.no_micro_data')}
        </Text>
      )}
      {items.map(([key, value], i) => (
        <View
          key={key}
          style={[
            styles.item,
            i > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
          ]}
        >
          <View style={[styles.icon, { backgroundColor: t.well }]}>
            <LineIcon icon={ICONS[key]} size={18} color={t.onSurfaceVariant} />
          </View>
          <View style={styles.text}>
            <Text style={{ color: t.onSurface, fontSize: fs.label }}>
              {tr(`trip.micro.${key}`)}
            </Text>
            <Text
              style={[
                styles.tip,
                {
                  color: t.onSurfaceVariant,
                  fontSize: fs.caption,
                  lineHeight: fs.caption * 1.35,
                },
              ]}
            >
              {tr(`trip.micro.${key}_tip`)}
            </Text>
          </View>
          <Text
            style={[styles.value, { color: t.onSurface, fontSize: fs.label }]}
          >
            {value}
          </Text>
        </View>
      ))}
    </WCard>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    marginEnd: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0 },
  tip: { marginTop: 2 },
  value: {
    paddingStart: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
