// Shared: the Data tab: what OverDrive sent and received each day. Counting is off until it is switched on.
import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Rect } from 'react-native-svg';
import type { DataUsageDay } from '@api/endpoints/performance';
import { sizeText } from '@i18n/bytes';
import { sizes } from '@theme/sizes';
import Chart, { type Plot } from '@components/charts/Chart';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import { NoChart, NoChartText } from './LineChart';
import { ChartCard, Legend, Ranges, StatsRow } from './parts';
import { labelled, LINE, say } from './perfText';
import { setUsageEnabled, useRanges, useUsage } from './reportStore';
import { dateFormat } from '@i18n/formats';
import { ChartColumnIcon } from '@components/icons/lucide';

const HEIGHT = 250;

/** The car's day keys name a day, not a moment: read and shown in UTC. */
const dayText = (key: string, style: Intl.DateTimeFormatOptions) =>
  dateFormat({ ...style, timeZone: 'UTC' }).format(
    new Date(`${key}T12:00:00Z`),
  );
const short = (d: DataUsageDay) =>
  dayText(d.date, { day: 'numeric', month: 'numeric' });

function UsageChart({ days }: { days: DataUsageDay[] }) {
  const t = usePageColors();
  const most = Math.max(1048576, ...days.map(d => d.total));
  const ticks = useMemo(
    () =>
      [0, 0.25, 0.5, 0.75, 1].map(at => ({
        at,
        label: sizeText(most * at, 1),
      })),
    [most],
  );
  const points = useMemo(
    () =>
      days.map((d, i) => ({
        x: (i + 0.5) / days.length,
        lines: [
          dayText(d.date, { weekday: 'short', day: 'numeric', month: 'short' }),
          labelled(say('data_usage_total'), sizeText(d.total, 1)),
          labelled(say('data_usage_wifi'), sizeText(d.wifi, 1)),
          labelled(say('data_usage_mobile'), sizeText(d.mobile, 1)),
          ...(d.other > 0
            ? [labelled(say('data_usage_other'), sizeText(d.other, 1))]
            : []),
        ],
      })),
    [days],
  );
  const draw = useCallback(
    (p: Plot) => {
      const slot = p.width / days.length;
      const w = clamp(slot * 0.7, 2, 28);
      return days.flatMap((d, i) => {
        let from = 0;
        return (
          [
            [d.mobile, LINE.volt],
            [d.wifi, t.tertiary],
            [d.other, t.outline],
          ] as const
        ).map(([bytes, color], k) => {
          const y = p.y((from + bytes) / most);
          const height = p.y(from / most) - y;
          from += bytes;
          return (
            <Rect
              key={`${d.date}${k}`}
              x={p.x((i + 0.5) / days.length) - w / 2}
              y={y}
              width={w}
              height={Math.max(0, height)}
              fill={color}
            />
          );
        });
      });
    },
    [days, most, t.tertiary, t.outline],
  );
  return (
    <Chart
      label={say('data_usage_title')}
      height={HEIGHT}
      left={64}
      ticks={ticks}
      axis={[
        short(days[0]),
        days.length > 2 ? short(days[Math.floor(days.length / 2)]) : '',
        days.length > 1 ? short(days[days.length - 1]) : '',
      ]}
      points={points}
      draw={draw}
    />
  );
}

export default function DataTab() {
  const t = usePageColors();
  const usage = useUsage();
  const range = useRanges(s => s.days);
  const days = usage?.days ?? [];
  const quiet = { color: t.outline, fontSize: sizes.fs.label };
  const note =
    usage?.available === false
      ? 'data_usage_unavailable'
      : days.length
      ? null
      : 'data_usage_collecting';
  return (
    <ChartCard
      icon={ChartColumnIcon}
      iconColor={t.tertiary}
      title={say('data_usage_title')}
      tint="0, 212, 170"
      end={
        <View style={styles.toggle}>
          <Text style={quiet}>{say('data_usage_enabled')}</Text>
          <Toggle
            value={!!usage?.enabled}
            disabled={!usage}
            label={say('data_usage_title')}
            onChange={setUsageEnabled}
          />
        </View>
      }
    >
      {usage && !usage.enabled && (
        <Text style={[styles.hint, quiet]}>{say('data_usage_hint')}</Text>
      )}
      {usage?.enabled && (
        <>
          <View style={styles.ranges}>
            <Ranges
              options={[
                { value: 7, label: say('range_7d') },
                { value: 30, label: say('range_30d') },
              ]}
              value={range}
              onChange={n => useRanges.setState({ days: n })}
            />
          </View>
          <StatsRow
            stats={(
              [
                ['data_usage_total', usage.total],
                ['data_usage_wifi', usage.totalWifi],
                ['data_usage_mobile', usage.totalMobile],
                ['data_usage_app', usage.totalApp],
                ['data_usage_background', usage.totalSystem],
              ] as const
            ).map(([key, bytes]) => ({
              label: say(key),
              value: sizeText(bytes ?? 0, 1),
            }))}
          />
          {days.length ? (
            <UsageChart days={days} />
          ) : (
            <NoChart height={HEIGHT}>
              <NoChartText text={say('data_usage_no_data')} />
            </NoChart>
          )}
          <Legend
            items={[
              { color: t.tertiary, label: say('data_usage_wifi') },
              { color: LINE.volt, label: say('data_usage_mobile') },
            ]}
          />
          {note && (
            <Text style={[styles.note, { color: t.outline }]}>{say(note)}</Text>
          )}
        </>
      )}
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hint: { paddingBottom: 12, lineHeight: 20 },
  ranges: { marginBottom: 12 },
  note: { marginTop: 10, fontSize: 12, textAlign: 'center' },
});
