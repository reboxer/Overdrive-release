// Shared: the Stats tab: the battery and cost cards, then the charts and the totals of all time.
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { shortDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import type { Period } from '@components/calendar/period';
import PillTabs from '@components/buttons/PillTabs';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { money, num } from '@lib/tripFormat';
import { isApproximate, kindOf, type Totals } from '../chargingFormat';
import { useChargingLayout } from '../chargingLayout';
import { EstimateNote } from '../Notes';
import { periodOptions } from '../sessions/SessionsTab';
import BarChart, { type Bar } from './BarChart';
import HealthChart from './HealthChart';
import HeroCards from './HeroCards';
import SocChart from './SocChart';
import type { Charging } from '../useCharging';
import { ChainLinkIcon } from '@components/icons/lineIcons';
import {
  CircleDollarSignIcon,
  ClockIcon,
  HeartIcon,
  WalletIcon,
  ZapIcon,
} from '@components/icons/lucide';

/** Whole from 10 up, else one decimal when there is one. */
const plain = (v: number) =>
  v >= 10 ? num(v, 0) : String(Math.round(v * 10) / 10);

/** Cards side by side, or below each other. */
function Pair({ row, children }: { row: boolean; children: React.ReactNode }) {
  const cards = React.Children.toArray(children);
  if (!cards.length) return null;
  return (
    <View style={[styles.pair, row && styles.row]}>
      {cards.map((card, i) => (
        <View key={i} style={row && styles.half}>
          {card}
        </View>
      ))}
    </View>
  );
}

export default function StatsTab({
  data,
  period,
  onPeriod,
  totals,
  onePage = false,
}: {
  data: Charging;
  period: Period;
  onPeriod: (period: Period) => void;
  /** The whole period's. */
  totals: Totals;
  /** Under the new interface's own cards, which say what goes on now. */
  onePage?: boolean;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const layout = useChargingLayout();
  const { summary: s, sessions, units, config } = data;
  const { currency } = units;

  const energy = useMemo<Bar[]>(
    () =>
      sessions
        .filter(x => !x.inProgress && (x.energyAdded ?? 0) > 0)
        .map(x => {
          const mark = isApproximate(x) ? '~' : '';
          const kind = kindOf(x);
          return {
            time: x.startTime,
            value: x.energyAdded!,
            color:
              kind === 'dc'
                ? t.tertiary
                : kind === 'unk'
                ? t.outline
                : t.primary,
            lines: [
              `${mark}${plain(x.energyAdded!)} kWh`,
              ...((x.cost ?? 0) > 0
                ? [`${mark}${money(x.cost!, currency)}`]
                : []),
              shortDay(x.startTime),
            ],
          };
        })
        .reverse(),
    [sessions, currency, t],
  );
  const costs = useMemo<Bar[]>(
    () =>
      (s?.daily ?? []).map(d => {
        const mark = d.estimated || d.incomplete ? '~' : '';
        return {
          time: d.day,
          value: d.cost ?? 0,
          color: t.primary,
          lines: [
            mark + money(d.cost ?? 0, currency),
            ...((d.energy ?? 0) > 0 ? [`${mark}${num(d.energy!, 1)} kWh`] : []),
            shortDay(d.day),
          ],
        };
      }),
    [s?.daily, currency, t],
  );
  const trend = s?.sohTrend ?? [];
  const guessedEver =
    (s?.lifetimeEstimatedSessions || s?.lifetimeIncompleteSessions || 0) > 0;
  const mark = guessedEver ? '~' : '';
  const ever = (s?.lifetimeSessions ?? 0) > 0;
  const hasCosts = (s?.periodCost ?? 0) > 0 && costs.some(c => c.value > 0);
  const nothing =
    !ever &&
    trend.length < 2 &&
    !hasCosts &&
    !energy.length &&
    !s?.live?.charging;
  const caption = { color: t.onSurfaceVariant, fontSize: fs.caption };
  const lifetime: [LineArt, string, string][] = [
    [
      ZapIcon,
      'charge.lifetime_energy',
      s?.lifetimeEnergyKwh ? `${mark}${num(s.lifetimeEnergyKwh, 0)} kWh` : '--',
    ],
    [
      ChainLinkIcon,
      'charge.lifetime_sessions',
      String(s?.lifetimeSessions ?? 0),
    ],
    [
      CircleDollarSignIcon,
      'charge.lifetime_cost',
      s?.lifetimeCost ? mark + money(s.lifetimeCost, currency) : '--',
    ],
  ];

  return (
    <View style={styles.page}>
      {!onePage && (
        <>
          <View style={styles.intro}>
            <Text
              style={[
                styles.introText,
                { color: t.onSurfaceVariant, fontSize: fs.label },
              ]}
            >
              {tr('charge.stats_intro')}
            </Text>
            <PillTabs
              options={periodOptions()}
              value={'days' in period ? period.days : null}
              onChange={days => onPeriod({ days })}
              {...layout.filter}
            />
          </View>
          <HeroCards data={data} totals={totals} />
        </>
      )}
      {(totals.approximate ||
        totals.liveCost > 0 ||
        guessedEver ||
        s?.live?.isEstimated) && <EstimateNote />}
      <SocChart
        history={data.soc}
        hours={data.socHours}
        onHours={data.setSocHours}
      />
      <Pair row={layout.twoCols}>
        {energy.length > 0 && (
          <WCard
            icon={ZapIcon}
            fold="never"
            title={tr('charge.chart_energy_title')}
          >
            <Text style={caption}>{tr('charge.chart_energy_sub')}</Text>
            <View style={styles.legend}>
              <View style={[styles.mark, { backgroundColor: t.primary }]} />
              <Text style={caption}>{tr('charge.tariff_ac_short')}</Text>
              <View
                style={[
                  styles.mark,
                  styles.second,
                  { backgroundColor: t.tertiary },
                ]}
              />
              <Text style={caption}>{tr('charge.tariff_dc_short')}</Text>
            </View>
            <BarChart
              bars={energy}
              height={190}
              left={52}
              label={tr('charge.chart_energy_title')}
              title={tr('charge.energy_bar_y')}
              format={plain}
            />
          </WCard>
        )}
        {ever && (
          <WCard
            icon={ClockIcon}
            fold="never"
            title={tr('charge.lifetime_stats_title')}
            style={layout.twoCols && styles.fill}
          >
            {lifetime.map(([icon, key, value], i) => (
              <View
                key={key}
                style={[
                  styles.total,
                  i > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                ]}
              >
                <LineIcon icon={icon} size={20} color={t.onSurfaceVariant} />
                <Text
                  style={[
                    styles.totalLabel,
                    { color: t.onSurfaceVariant, fontSize: fs.label },
                  ]}
                >
                  {tr(key)}
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { color: t.onSurface, fontSize: fs.title },
                  ]}
                >
                  {value}
                </Text>
              </View>
            ))}
          </WCard>
        )}
      </Pair>
      <Pair row={layout.twoCols}>
        {trend.length > 1 && (
          <WCard
            icon={HeartIcon}
            fold="never"
            title={tr('charge.chart_soh_title')}
          >
            <HealthChart trend={trend} />
          </WCard>
        )}
        {hasCosts && (
          <WCard
            icon={WalletIcon}
            fold="never"
            title={tr('charge.chart_cost_title')}
          >
            <BarChart
              bars={costs}
              height={180}
              left={56}
              label={tr('charge.chart_cost_title')}
              format={v => money(v, currency)}
            />
          </WCard>
        )}
      </Pair>
      {data.status === 'ready' && nothing && (
        <View style={styles.empty}>
          <LineIcon
            icon={ZapIcon}
            size={48}
            color={t.outline}
            strokeWidth={1.6}
          />
          <Text
            style={[
              styles.emptyTitle,
              { color: t.onSurface, fontSize: fs.title },
            ]}
          >
            {tr(
              config?.enabled === false
                ? 'charge.disabled_hint'
                : 'charge.no_data_yet',
            )}
          </Text>
          <Text
            style={[
              styles.emptyText,
              { color: t.onSurfaceVariant, fontSize: fs.label },
            ]}
          >
            {tr('charge.no_data_hint')}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  intro: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  introText: { flexShrink: 1, fontWeight: '500' },
  pair: { gap: 16 },
  row: { flexDirection: 'row' },
  fill: { flex: 1 },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  mark: { width: 10, height: 10, borderRadius: 3 },
  second: { marginStart: 10 },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
  },
  totalLabel: { flex: 1 },
  totalValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { marginTop: 16, fontWeight: '600', textAlign: 'center' },
  emptyText: { marginTop: 6, textAlign: 'center' },
});
