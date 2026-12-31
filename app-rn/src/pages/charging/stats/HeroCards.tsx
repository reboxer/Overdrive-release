// Shared: the Stats tab's first row: battery level, average power, cost, and when the charge will be done.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { SocPoint } from '@api/endpoints/charging';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import AutoGrid from '@components/cards/AutoGrid';
import { usePageColors } from '@theme/colors';
import { dist, money, num } from '@lib/tripFormat';
import { clamp } from '@lib/values';
import {
  averagePower,
  completionOf,
  liveRate,
  type Totals,
} from '../chargingFormat';
import type { Charging } from '../useCharging';
import { useTile } from '@theme/surface';
import {
  CarFrontIcon,
  CircleDollarSignIcon,
  ClockIcon,
  HeartIcon,
  ZapIcon,
} from '@components/icons/lucide';

const HOUR = 3600000;
const RADIUS = 48;
const LENGTH = 2 * Math.PI * RADIUS;

/** The newest reading in range; undefined when there is none or it is too old to pass for now. */
function newest(
  history: SocPoint[],
  key: 'soc' | 'range' | 'soh',
  max: number,
  maxAge = Infinity,
): number | undefined {
  for (let i = history.length - 1; i >= 0; i--) {
    const v = history[i][key];
    if (v != null && v >= 0 && v <= max && (v > 0 || key !== 'soh'))
      return Math.abs(Date.now() - history[i].t) <= maxAge ? v : undefined;
  }
  return undefined;
}

function BatteryCard({ data }: { data: Charging }) {
  const t = usePageColors();
  const tile = useTile();
  const fs = sizes.fs;
  const { summary, soc: history, units } = data;
  const live = summary?.live;
  const trend = summary?.sohTrend;
  const soc = live?.socPercent ?? newest(history, 'soc', 100, 2 * HOUR);
  const range = live?.rangeKm ?? newest(history, 'range', Infinity, 2 * HOUR);
  const health =
    live?.sohPercent ||
    newest(history, 'soh', 100) ||
    trend?.[trend.length - 1]?.soh;
  const arc = (clamp(soc ?? 0, 0, 100) / 100) * LENGTH;
  const circle = { cx: 60, cy: 60, r: RADIUS, fill: 'none', strokeWidth: 8 };
  const meta = { color: t.onSurfaceVariant, fontSize: fs.label };
  return (
    <View style={[styles.battery, tile]}>
      <View style={styles.gauge}>
        <View style={styles.fromTop}>
          <Svg width={120} height={120}>
            <Circle {...circle} stroke={t.hairline} />
            {arc > 0 && (
              <Circle
                {...circle}
                stroke={t.primary}
                strokeLinecap="round"
                strokeDasharray={`${arc},${LENGTH}`}
              />
            )}
          </Svg>
        </View>
        <View style={styles.gaugeText}>
          <Text style={[styles.level, { color: t.onSurface }]}>
            {soc == null ? '--' : `${Math.round(soc)}%`}
          </Text>
          <Text
            style={[
              styles.levelLabel,
              { color: t.onSurfaceVariant, fontSize: fs.caption },
            ]}
          >
            {tr('charge.hero_soc')}
          </Text>
        </View>
      </View>
      <View style={styles.meta}>
        <LineIcon icon={CarFrontIcon} size={17} color={t.primary} />
        <Text style={meta}>{range == null ? '--' : dist(range, units)}</Text>
        <View style={[styles.divider, { backgroundColor: t.outlineVariant }]} />
        <LineIcon icon={HeartIcon} size={17} color={t.primary} />
        <Text style={meta}>
          {tr('charge.hero_health', {
            value: health ? `${Math.round(health)}%` : '--',
          })}
        </Text>
      </View>
    </View>
  );
}

function ValueCard({
  icon,
  tertiary = false,
  label,
  value,
  unit,
  note,
}: {
  icon: LineArt;
  tertiary?: boolean;
  label: string;
  value: string;
  unit?: string;
  note?: string;
}) {
  const t = usePageColors();
  const tile = useTile();
  const fs = sizes.fs;
  const muted = { color: t.onSurfaceVariant };
  return (
    <View style={[styles.card, tile]}>
      <View
        style={[
          styles.icon,
          { backgroundColor: tertiary ? t.tertiarySoft : t.primarySoft },
        ]}
      >
        <LineIcon
          icon={icon}
          size={24}
          color={tertiary ? t.tertiary : t.primary}
        />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.label, muted, { fontSize: fs.label }]}>
          {label}
        </Text>
        <Text style={[styles.value, { color: t.onSurface }]}>
          {value}
          {unit && (
            <Text style={[styles.label, muted, { fontSize: fs.body }]}>
              {` ${unit}`}
            </Text>
          )}
        </Text>
        {!!note && (
          <Text style={[styles.note, muted, { fontSize: fs.label }]}>
            {note}
          </Text>
        )}
      </View>
    </View>
  );
}

/** This charge's cost, else the period's, else what a kWh costs. */
function costOf(data: Charging, totals: Totals) {
  const { summary, config, units } = data;
  const live = summary?.live;
  if (totals.liveCost > 0)
    return {
      label: tr('charge.hero_cost_session'),
      value: money(
        live!.sessionKwh! *
          liveRate(
            data.sessions.find(s => s.inProgress),
            config,
          ),
        units.currency,
      ),
      note: tr('charge.cost_estimated'),
    };
  const mark = totals.approximate ? '~' : '';
  if ((summary?.periodCost ?? 0) > 0) {
    const each = summary!.avgCostPerKwh ?? 0;
    return {
      label: tr('charge.hero_cost_period'),
      value: mark + money(summary!.periodCost!, units.currency),
      note:
        each > 0
          ? `${mark}${money(each, units.currency)}${tr('charge.per_kwh')}`
          : '',
    };
  }
  return {
    label: tr('charge.hero_cost'),
    value: units.rate > 0 ? money(units.rate, units.currency) : '--',
    note: units.rate > 0 ? tr('charge.cost_configured') : '',
  };
}

export default function HeroCards({
  data,
  totals,
}: {
  data: Charging;
  totals: Totals;
}) {
  const live = data.summary?.live;
  const power = averagePower(live, data.sessions);
  const completion = completionOf(live);
  return (
    <AutoGrid min={260} gap={16}>
      <BatteryCard data={data} />
      <ValueCard
        icon={ZapIcon}
        label={tr('charge.hero_avg_power')}
        value={power.kw > 0 ? num(power.kw, 1) : '--'}
        unit="kW"
        note={tr(
          `charge.power_${
            power.live ? 'live' : power.kw > 0 ? 'period' : 'waiting'
          }`,
        )}
      />
      <ValueCard
        icon={CircleDollarSignIcon}
        tertiary
        {...costOf(data, totals)}
      />
      {completion && (
        <ValueCard
          icon={ClockIcon}
          label={tr('charge.metric_ttf')}
          value={completion.value}
          note={completion.at}
        />
      )}
    </AutoGrid>
  );
}

const styles = StyleSheet.create({
  battery: {
    flex: 1,
    minHeight: 184,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  gauge: { width: 120, height: 120 },
  fromTop: { transform: [{ rotate: '-90deg' }] },
  gaugeText: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  level: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  levelLabel: { marginTop: 2, fontWeight: '600', textAlign: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  divider: { width: 1, height: 17, marginHorizontal: 4 },
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 132,
    padding: 20,
    borderRadius: 20,
  },
  icon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  copy: { flex: 1, minWidth: 0 },
  label: { fontWeight: '600' },
  value: {
    marginTop: 6,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  note: { marginTop: 4 },
});
