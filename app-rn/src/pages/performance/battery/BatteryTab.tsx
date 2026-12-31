// Shared: the Battery tab: charge, 12 V and temperature over time, battery health, and the pack right now.
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { distText, useCarUnits } from '@hooks/useCarUnits';
import AutoGrid from '@components/cards/AutoGrid';
import { usePageColors, type PageColors } from '@theme/colors';
import HealthCard from './HealthCard';
import LineChart, {
  NoChart,
  NoChartText,
  PERCENT,
  scaleOf,
  type Series,
} from '../LineChart';
import {
  Bar,
  ChartCard,
  Details,
  Legend,
  MetricCard,
  Ranges,
  StateBadge,
  StatsRow,
  Subtitle,
} from '../parts';
import { LINE, num, orDash, say, useSohColor } from '../perfText';
import { useBattery, useCells, useRanges, useSoc } from '../reportStore';
import type { BatteryReport, SocHistory } from '@api/endpoints/performance';
import {
  Battery12vIcon,
  BatteryCellsIcon,
  EvBatteryIcon,
} from '@components/icons/lineIcons';
import { ActivityIcon } from '@components/icons/lucide';

const LOW_VOLTS = 11.5;

type SocPoint = NonNullable<SocHistory['history']>[number];
type VoltPoint = NonNullable<BatteryReport['voltageHistory']>[number];
type TempPoint = NonNullable<BatteryReport['thermalHistory']>[number];

const ranges = () => [
  { value: 24, label: say('range_24h') },
  { value: 72, label: say('range_3d') },
  { value: 168, label: say('range_7d') },
];

const within = <P extends { t: number }>(
  list: P[] | undefined,
  hours: number,
) => {
  const since = Date.now() - hours * 3600000;
  return (list ?? []).filter(p => p.t >= since);
};

const socLines = (p: SocPoint) => ({
  values: [`${num(p.soc, 1)}%`],
  notes: [
    ...(p.kwh && p.kwh > 0 ? [`${num(p.kwh, 1)} kWh`] : []),
    say(p.charging ? 'status_charging' : 'status_not_charging'),
    ...(p.range && p.range > 0
      ? [say('tooltip_range_km', { km: p.range.toFixed(0) })]
      : []),
  ],
});
const voltLines = (p: VoltPoint) => ({
  values: [`${num(p.voltage, 2)} V`],
  notes: [
    ...(p.charging ? [say('status_charging')] : []),
    say(p.voltage < LOW_VOLTS ? 'status_low_voltage' : 'status_normal'),
  ],
});
const VOLTS: Series<VoltPoint>[] = [
  { color: LINE.volt, value: p => p.voltage },
];
const WARN_VOLTS = { value: LOW_VOLTS, color: LINE.high };
const TEMPS: Series<TempPoint>[] = [
  { color: LINE.high, value: p => p.high },
  { color: LINE.low, value: p => p.low },
  { color: LINE.avg, value: p => p.avg },
];
const tempLines = (p: TempPoint) => ({
  values: (
    [
      ['hi', p.high],
      ['lo', p.low],
      ['avg', p.avg],
    ] as const
  ).flatMap(([key, v]) =>
    v == null ? [] : [say(`tooltip_temp_${key}`, { value: num(v, 1) })],
  ),
  notes: p.charging ? [say('status_charging')] : [],
});

function SocCard() {
  const t = usePageColors();
  const { soc, stale } = useSoc();
  const socHours = useRanges(s => s.socHours);
  const history = soc?.history ?? [];
  const last = history[history.length - 1];
  const s = soc?.stats ?? {};
  const now = s.currentSoc ?? last?.soc;
  const old = now != null && stale ? ` • ${say('soc_stale_suffix')}` : '';
  const series = useMemo<Series<SocPoint>[]>(
    () => [{ color: t.online, value: p => p.soc }],
    [t.online],
  );
  const whole = (v?: number) => orDash(v, '%');
  return (
    <ChartCard
      icon={Battery12vIcon}
      iconColor={t.online}
      title={say('soc_history')}
      tint="0, 212, 170"
      end={
        <Ranges
          options={ranges()}
          value={socHours}
          onChange={hours => useRanges.setState({ socHours: hours })}
        />
      }
    >
      <StatsRow
        stats={[
          { label: say('label_current'), value: whole(now) + old },
          {
            label: say('label_energy'),
            value: orDash(last?.kwh || null, ' kWh', 1),
          },
          { label: say('label_min'), value: whole(s.minSoc) },
          { label: say('label_max'), value: whole(s.maxSoc) },
          { label: say('label_avg'), value: whole(s.avgSoc) },
          { label: say('label_charges'), value: orDash(s.chargingSessions) },
        ]}
      />
      {history.length > 1 ? (
        <LineChart
          fill
          label={say('soc_history')}
          height={250}
          points={history}
          hours={socHours}
          series={series}
          scale={PERCENT}
          lines={socLines}
        />
      ) : (
        <NoChart height={250}>
          {last ? (
            <>
              <Text style={[styles.big, { color: t.online }]}>
                {whole(last.soc)}
              </Text>
              <NoChartText text={say('soc_current_label')} />
              <NoChartText text={say('soc_history_will_build')} />
            </>
          ) : (
            soc && (
              <>
                <NoChartText text={say('soc_no_data')} />
                <NoChartText text={say('soc_will_appear')} />
              </>
            )
          )}
        </NoChart>
      )}
      <Legend
        items={[
          { color: t.online, label: say('legend_soc') },
          { color: t.tertiary, label: tr('abrp.charging') },
        ]}
      />
    </ChartCard>
  );
}

function VoltageCard() {
  const t = usePageColors();
  const battery = useBattery();
  const hours = useRanges(s => s.voltHours);
  const points = useMemo(
    () => within(battery?.voltageHistory, hours),
    [battery, hours],
  );
  const scale = useMemo(() => {
    const v = points.map(p => p.voltage);
    const min = Math.floor(Math.min(...v) / 0.5) * 0.5 - 0.5;
    const max = Math.ceil(Math.max(...v) / 0.5) * 0.5 + 0.5;
    return scaleOf(Math.min(min, 10.5), max, 0.5, x => `${num(x, 1)} V`);
  }, [points]);
  const s = battery?.voltageStats;
  const volts = (v?: number) => orDash(v || null, ' V', 2);
  return (
    <ChartCard
      icon={Battery12vIcon}
      iconColor={LINE.volt}
      title={say('batt12v_history')}
      tint="0, 212, 170"
      end={
        <Ranges
          options={ranges()}
          value={hours}
          onChange={h => useRanges.setState({ voltHours: h })}
        />
      }
    >
      <StatsRow
        stats={[
          {
            label: say('label_current'),
            value: volts(battery?.current?.voltage12v),
          },
          { label: say('label_min'), value: volts(s?.min) },
          { label: say('label_max'), value: volts(s?.max) },
          { label: say('label_avg'), value: volts(s?.avg) },
        ]}
      />
      {points.length > 1 ? (
        <LineChart
          label={say('batt12v_history')}
          height={200}
          points={points}
          hours={hours}
          series={VOLTS}
          scale={scale}
          warnAt={WARN_VOLTS}
          lines={voltLines}
        />
      ) : (
        <NoChart height={200}>
          {battery && <NoChartText text={say('soc_history_will_build')} />}
        </NoChart>
      )}
      <Legend
        hint={say('chart_hint')}
        items={[
          { color: LINE.volt, label: say('legend_12v') },
          { color: LINE.high, label: say('legend_warn_115') },
          { color: t.tertiary, label: tr('abrp.charging') },
        ]}
      />
    </ChartCard>
  );
}

const THERMAL: Record<string, [string, (t: PageColors) => string]> = {
  NORMAL: ['thermal_normal', t => t.online],
  WARNING: ['thermal_warning', t => t.warning],
  CRITICAL: ['thermal_critical', t => t.bad],
};

function ThermalCard() {
  const t = usePageColors();
  const purple = useSohColor();
  const battery = useBattery();
  const hours = useRanges(s => s.tempHours);
  const points = useMemo(
    () => within(battery?.thermalHistory, hours),
    [battery, hours],
  );
  const scale = useMemo(() => {
    const v = points
      .flatMap(p => [p.high, p.low, p.avg])
      .filter((x): x is number => x != null);
    if (!v.length) return null;
    return scaleOf(
      Math.floor(Math.min(...v) / 5) * 5 - 5,
      Math.ceil(Math.max(...v) / 5) * 5 + 5,
      5,
      x => `${x}°C`,
    );
  }, [points]);
  const c = battery?.current ?? {};
  const degrees = (v?: number) => orDash(v, '°C', 1);
  const state = c.thermalStatus ? THERMAL[c.thermalStatus] : undefined;
  return (
    <ChartCard
      icon={ActivityIcon}
      iconColor={purple}
      title={say('battery_health')}
      tint="0, 212, 170"
      end={
        <Ranges
          options={ranges()}
          value={hours}
          onChange={h => useRanges.setState({ tempHours: h })}
        />
      }
    >
      <StatsRow
        stats={[
          {
            label: say('label_soh'),
            value: orDash(c.soh, '%', 1),
            color: purple,
          },
          {
            label: say('label_est_cap'),
            value: orDash(c.estimatedCapacityKwh || null, ' kWh', 1),
          },
          { label: say('label_temp_hi'), value: degrees(c.tempHigh) },
          { label: say('label_temp_lo'), value: degrees(c.tempLow) },
          { label: say('label_temp_delta'), value: degrees(c.tempDelta) },
          {
            label: say('label_status'),
            value: state ? say(state[0]) : c.thermalStatus || '--',
            color: state ? state[1](t) : t.outline,
          },
        ]}
      />
      {points.length > 1 && scale ? (
        <LineChart
          label={say('battery_health')}
          height={220}
          points={points}
          hours={hours}
          series={TEMPS}
          scale={scale}
          lines={tempLines}
        />
      ) : (
        <NoChart height={220}>
          {battery && <NoChartText text={say('soc_history_will_build')} />}
        </NoChart>
      )}
      <Legend
        hint={say('chart_hint')}
        items={[
          { color: LINE.high, label: say('legend_high') },
          { color: LINE.low, label: say('legend_low') },
          { color: LINE.avg, label: say('legend_avg') },
          { color: t.tertiary, label: tr('abrp.charging') },
        ]}
      />
    </ChartCard>
  );
}

function PackCard() {
  const t = usePageColors();
  const units = useCarUnits();
  const { soc, stale } = useSoc();
  const reported = useBattery()?.current?.soh;
  const last = soc?.history?.[soc.history.length - 1];
  const now = soc?.stats?.currentSoc ?? last?.soc;
  const health = reported ?? (last?.soh || undefined);
  const badge =
    health === undefined
      ? null
      : health >= 90
      ? [t.online, t.successSoft]
      : health >= 80
      ? [t.primary, t.primarySoft]
      : health >= 70
      ? [t.warning, t.warningSoft]
      : [t.bad, t.badSoft];
  return (
    <MetricCard
      icon={EvBatteryIcon}
      title={say('card_ev_battery')}
      value={orDash(now)}
      unit={`%${
        stale && now !== undefined ? ` • ${say('soc_stale_suffix')}` : ''
      }`}
      level={
        now === undefined || now >= 30 ? 'ok' : now < 15 ? 'danger' : 'warning'
      }
      badge={
        badge && (
          <StateBadge
            text={say('soh_badge', { pct: health!.toFixed(0) })}
            color={badge[0]}
            back={badge[1]}
          />
        )
      }
    >
      <Subtitle>
        {say('card_kwh_remaining', { kwh: orDash(last?.kwh || null, '', 1) })}
      </Subtitle>
      <Bar percent={now ?? 0} color={t.online} />
      <Details
        stats={[
          {
            label: say('card_range'),
            value: last?.range
              ? distText(last.range, units)
              : `-- ${units.mi ? 'mi' : 'km'}`,
          },
          { label: say('label_soh'), value: orDash(health, '%', 1) },
          {
            label: say('card_status'),
            value: !soc
              ? '--'
              : say(last?.charging ? 'status_charging' : 'status_idle'),
            color: last?.charging ? t.primary : undefined,
          },
        ]}
      />
    </MetricCard>
  );
}

/** Only when the car reports cell or pack voltages. */
function CellsCard() {
  const c = useCells() ?? {};
  const { cellVoltMin: lo, cellVoltMax: hi } = c;
  const gap = lo != null && hi != null && hi >= lo ? (hi - lo) * 1000 : null;
  return (
    <MetricCard
      icon={BatteryCellsIcon}
      title={say('card_cells')}
      value={orDash(gap)}
      unit="mV"
    >
      <Subtitle>{say('cells_spread_desc')}</Subtitle>
      <Details
        stats={[
          { label: say('cells_lowest'), value: orDash(lo, ' V', 3) },
          { label: say('cells_highest'), value: orDash(hi, ' V', 3) },
          { label: say('cells_pack'), value: orDash(c.packVolt, ' V') },
          { label: say('cells_avg_temp'), value: orDash(c.tempAvg, '°C', 1) },
        ]}
      />
    </MetricCard>
  );
}

export default function BatteryTab({
  onHealthCard,
  onVoltCard,
}: {
  /** Asked for by a link: gets where the health card is, once it has its data. */
  onHealthCard?: (y: number) => void;
  /** The same for the 12 V history. */
  onVoltCard?: (y: number) => void;
}) {
  const [at, setAt] = useState<number | null>(null);
  const [voltAt, setVoltAt] = useState<number | null>(null);
  const loaded = !!useBattery();
  useEffect(() => {
    if (loaded && voltAt !== null) onVoltCard?.(voltAt);
  }, [loaded, voltAt, onVoltCard]);
  const { packVolt, cellVoltMin, cellVoltMax } = useCells() ?? {};
  const cells =
    packVolt != null ||
    (cellVoltMin != null && cellVoltMax != null && cellVoltMax >= cellVoltMin);
  return (
    <>
      <SocCard />
      <View onLayout={e => setVoltAt(e.nativeEvent.layout.y)}>
        <VoltageCard />
      </View>
      <ThermalCard />
      <View onLayout={e => setAt(e.nativeEvent.layout.y)}>
        <HealthCard
          onShown={
            onHealthCard && at !== null ? () => onHealthCard(at) : undefined
          }
        />
      </View>
      <AutoGrid min={280} gap={16}>
        <PackCard />
        {cells && <CellsCard />}
      </AutoGrid>
    </>
  );
}

const styles = StyleSheet.create({
  big: { fontSize: 48, fontWeight: '700' },
});
