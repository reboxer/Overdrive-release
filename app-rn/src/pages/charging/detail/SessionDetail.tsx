// Shared: one charge: its numbers, its power curve and cell temperatures (charging.js showDetail).
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  getChargingSamples,
  getChargingSession,
  type ChargingSample,
  type ChargingSession,
} from '@api/endpoints/charging';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import HeaderButton from '@components/buttons/HeaderButton';
import { useNarrow, usePagePad } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import type { Units } from '@lib/tripFormat';
import { askCost } from '../chargingActions';
import {
  dateTime,
  degrees,
  isChargingNow,
  kindLabel,
  kw,
  minutesText,
  peakOf,
  socText,
} from '../chargingFormat';
import { useChargingLayout } from '../chargingLayout';
import { Metrics, Overview, socCaption } from './Overview';
import {
  hasPower,
  PowerChart,
  TemperatureChart,
  warmthOf,
} from './SampleCharts';
import { QualityNote } from '../Notes';
import { LiveBadge } from '../sessions/SessionCard';
import Spinner from '@components/feedback/Spinner';
import DetailHeader from '@components/layout/DetailHeader';
import LoadState from '@components/feedback/LoadState';
import { BatteryUprightIcon } from '@components/icons/lineIcons';
import {
  ClockIcon,
  ThermometerIcon,
  TrashIcon,
  ZapIcon,
} from '@components/icons/lucide';

type Stat = { icon: LineArt; value: string; label: string };

function ChartCard({
  title,
  stats,
  children,
}: {
  title: string;
  stats: Stat[];
  /** The chart; without one the note says there is no curve. */
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const narrow = useNarrow();
  const { twoCols } = useChargingLayout();
  const fs = sizes.fs;
  return (
    <WCard fold="never" title={title} style={twoCols && styles.flex}>
      {children || (
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
          {tr('charge.detail_no_samples')}
        </Text>
      )}
      <View style={styles.stats}>
        {stats.map(x => (
          <View
            key={x.label}
            style={[
              styles.stat,
              narrow && styles.statNarrow,
              { backgroundColor: t.well },
            ]}
          >
            <LineIcon icon={x.icon} size={20} color={t.onSurfaceVariant} />
            <View style={narrow ? undefined : styles.flex}>
              <Text
                style={[
                  styles.statValue,
                  { color: t.onSurface, fontSize: fs.body },
                ]}
              >
                {x.value}
              </Text>
              <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
                {x.label}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </WCard>
  );
}

/** The highest, lowest and mean cell temperature, from the session and its samples together. */
function temperatures(s: ChargingSession, samples: ChargingSample[]) {
  const known = (list: (number | null | undefined)[]) =>
    list.filter((v): v is number => v != null);
  const highs = known([s.tempHigh, ...samples.map(x => x.tempHigh ?? x.temp)]);
  const lows = known([s.tempLow, ...samples.map(x => x.tempLow ?? x.temp)]);
  const means = known(samples.map(x => x.temp));
  const text = (v: number | null | undefined) =>
    v == null ? '--' : degrees(v, 1);
  return {
    high: text(highs.length ? Math.max(...highs) : null),
    low: text(lows.length ? Math.min(...lows) : null),
    average: text(
      means.length
        ? means.reduce((a, b) => a + b, 0) / means.length
        : s.tempAvg,
    ),
  };
}

interface Props {
  id: ChargingSession['id'];
  /** The list's row, shown until the rest arrives; it also has the live values. */
  row?: ChargingSession;
  units: Units;
  onBack: () => void;
  /** Undefined when there is no session that way. */
  onPrevious?: () => void;
  onNext?: () => void;
  onDelete: (id: ChargingSession['id']) => void;
  onChanged: (
    id: ChargingSession['id'],
    change: Partial<ChargingSession>,
  ) => void;
}

/** Mount it with the session's id as key: every session starts fresh. */
export default function SessionDetail({
  id,
  row,
  units,
  onBack,
  onPrevious,
  onNext,
  onDelete,
  onChanged,
}: Props) {
  const padH = usePagePad();
  const t = usePageColors();
  const layout = useChargingLayout();
  const fs = sizes.fs;
  // Read again once the charge has ended.
  const going = !!row?.inProgress;
  const key = ['charging', 'session', id, going];
  const {
    data: full,
    failed,
    again,
  } = useRead(key, signal => getChargingSession(id, signal), { keep: true });
  const { data: samples } = useRead(
    ['charging', 'samples', id, going],
    signal => getChargingSamples(id, signal).catch((): ChargingSample[] => []),
    { keep: true },
  );
  // A charge going on: its row is refreshed with the list, the rest is read once.
  const s = row?.inProgress ? { ...full, ...row } : full ?? row;

  const warmth = useMemo(() => warmthOf(samples ?? []), [samples]);
  const temps = s && temperatures(s, samples ?? []);
  const spinner = <Spinner style={styles.wait} />;

  const editCost = () => {
    if (!s) return;
    askCost(s, cost => {
      const change: Partial<ChargingSession> = {
        cost,
        electricityRate:
          cost !== null && (s.energyAdded ?? 0) > 0
            ? cost / s.energyAdded!
            : null,
        tariffId: null,
        tariffLabel: null,
      };
      queries.setQueryData<ChargingSession>(key, x => x && { ...x, ...change });
      onChanged(id, change);
    });
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.body }]}>
      <ScrollView contentContainerStyle={styles.page}>
        <DetailHeader
          back={tr('charge.detail_back')}
          onBack={onBack}
          onPrevious={onPrevious}
          onNext={onNext}
        />
        <View style={[styles.body, { paddingHorizontal: padH }]}>
          {!s && <LoadState failed={failed} onRetry={again} />}
          {s && temps && (
            <>
              <View style={styles.titleRow}>
                <View style={styles.titleText}>
                  <View style={styles.titleLine}>
                    <Text
                      accessibilityRole="header"
                      style={[
                        styles.title,
                        { color: t.onSurface, fontSize: fs.headline },
                      ]}
                    >
                      {`${kindLabel(s)} · ${dateTime(s.startTime)}`}
                    </Text>
                    {isChargingNow(s) && <LiveBadge />}
                  </View>
                  <Text
                    style={[
                      styles.subtitle,
                      { color: t.onSurfaceVariant, fontSize: fs.label },
                    ]}
                  >
                    {[
                      isChargingNow(s) && tr('charge.in_progress'),
                      socText(s.startSoc, s.endSoc),
                      s.durationMinutes != null &&
                        minutesText(s.durationMinutes),
                    ]
                      .filter(Boolean)
                      .join('  ·  ')}
                  </Text>
                </View>
                {!s.inProgress && (
                  <HeaderButton
                    icon={TrashIcon}
                    label={tr('charge.delete_session_title')}
                    onPress={() => onDelete(id)}
                  />
                )}
              </View>
              <QualityNote session={s} />
              <Overview session={s} />
              <Metrics session={s} units={units} onEditCost={editCost} />
              <View style={[styles.charts, layout.twoCols && styles.row]}>
                <ChartCard
                  title={tr('charge.chart_power_title')}
                  stats={[
                    {
                      icon: ZapIcon,
                      value: peakOf(s) > 0 ? kw(peakOf(s)) : '--',
                      label: tr('charge.detail_peak_power'),
                    },
                    {
                      icon: ClockIcon,
                      value: minutesText(s.durationMinutes),
                      label: tr('charge.detail_duration'),
                    },
                    {
                      icon: BatteryUprightIcon,
                      value: socText(s.startSoc, s.endSoc) ?? '--',
                      label: socCaption(s),
                    },
                  ]}
                >
                  {!samples
                    ? spinner
                    : hasPower(samples) && <PowerChart samples={samples} />}
                </ChartCard>
                <ChartCard
                  title={tr('charge.chart_temp_title')}
                  stats={[
                    {
                      icon: ThermometerIcon,
                      value: temps.high,
                      label: tr('charge.detail_highest'),
                    },
                    {
                      icon: ThermometerIcon,
                      value: temps.low,
                      label: tr('charge.detail_lowest'),
                    },
                    {
                      icon: ThermometerIcon,
                      value: temps.average,
                      label: tr('charge.detail_average'),
                    },
                  ]}
                >
                  {!samples
                    ? spinner
                    : warmth.length > 1 && <TemperatureChart warmth={warmth} />}
                </ChartCard>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  page: { paddingBottom: 32 },
  body: { gap: 16 },
  wait: { paddingVertical: 48 },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleText: { flexShrink: 1 },
  titleLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  title: { fontWeight: '700' },
  subtitle: { marginTop: 4 },
  charts: { gap: 16 },
  row: { flexDirection: 'row' },
  stats: { flexDirection: 'row', gap: 8, marginTop: 12 },
  stat: {
    flex: 1,
    flexBasis: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  statNarrow: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
  statValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
