// Shared: this trip against the others on the same route (trips.js loadRouteComparison), with the best and worst
// one on a map.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getTripGps, type SimilarTrips, type Trip } from '@api/endpoints/trip';
import { shortDay, timeOfDay } from '@i18n/dateText';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import MapView, { type LatLon, type MapLine } from '@components/map/MapView';
import { sizes } from '@theme/sizes';
import type { Usual } from '../simple/oneTrip';
import Sparkline from './Sparkline';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { money, num, tripEnergy, type Units } from '@lib/tripFormat';
import { END } from '@theme/sides';
import {
  BanknoteIcon,
  ChartNoAxesColumnIcon,
  ChevronRightIcon,
  ClockIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  ZapIcon,
} from '@components/icons/lucide';
const COLORS = { current: '#6366F1', best: '#22C55E', worst: '#EF4444' };

type RouteId = keyof typeof COLORS;

/** The routes on one map: worst dashed underneath, then best, then this trip. */
function CompareMap({ ids }: { ids: Partial<Record<RouteId, Trip['id']>> }) {
  const t = usePageColors();
  const fs = sizes.fs;
  const { data: routes } = useRead(['trips', 'routes', ids], async signal => {
    const lines = await Promise.all(
      Object.entries(ids).map(async ([name, id]) => [
        name,
        await getTripGps(id, signal).catch((): LatLon[] => []),
      ]),
    );
    return Object.fromEntries(lines) as Partial<Record<RouteId, LatLon[]>>;
  });
  const lines = useMemo<MapLine[]>(() => {
    const style: [RouteId, Partial<MapLine>][] = [
      ['worst', { opacity: 0.5, dash: '10,8' }],
      ['best', { opacity: 0.7 }],
      ['current', { opacity: 1 }],
    ];
    return style
      .filter(([id]) => (routes?.[id]?.length ?? 0) > 1)
      .map(([id, extra]) => ({
        points: routes![id]!,
        color: COLORS[id],
        width: 5,
        ...extra,
      }));
  }, [routes]);
  if (!lines.length)
    return (
      <View style={[styles.mapNote, { backgroundColor: t.well }]}>
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
          {tr(routes ? 'trip.routes_load_failed' : 'trip.loading_routes')}
        </Text>
      </View>
    );
  return (
    <>
      <View style={styles.map}>
        <MapView lines={lines} height={300} padding={20} />
      </View>
      <View style={styles.legend}>
        {(['current', 'best', 'worst'] as const)
          .filter(id => routes?.[id]?.length)
          .map(id => (
            <View key={id} style={styles.key}>
              <View style={[styles.swatch, { backgroundColor: COLORS[id] }]} />
              <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
                {tr(`trip.route_legend_${id}`)}
              </Text>
            </View>
          ))}
      </View>
    </>
  );
}

export default function RouteComparison({
  trip,
  similar,
  units,
  usual,
  onOpen,
}: {
  trip: Trip;
  similar: SimilarTrips;
  units: Units;
  /** The new interface's own rule for "usual"; undefined on the classic one. */
  usual?: Usual | null;
  onOpen: (id: Trip['id']) => void;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const [map, setMap] = useState(false);
  const others = similar.similar ?? [];
  const stats = similar.stats ?? {};
  const count = similar.count ?? others.length;
  const sym = trip.currency || units.currency;
  const energy = tripEnergy(trip);
  const known = others.map(tripEnergy).filter(e => e > 0);
  const mean = known.length
    ? known.reduce((a, b) => a + b, 0) / known.length
    : 0;
  const average = usual === undefined ? mean : usual?.kwh ?? 0;
  const better = usual ? usual.pct < 0 : energy < average;
  const own = trip.efficiencySocPerKm || 0;
  const rank =
    1 + others.filter(x => (x.efficiencySocPerKm || 999) < own).length;
  const pct = average ? Math.abs(((energy - average) / average) * 100) : 0;
  const bannerInk = better ? t.primary : t.warning;
  const best = Number(stats.bestTripId) > 0 ? stats.bestTripId : undefined;
  const worst = Number(stats.worstTripId) > 0 ? stats.worstTripId : undefined;

  const eyebrow = [
    styles.eyebrow,
    { color: t.onSurfaceVariant, fontSize: fs.caption },
  ];
  const column = (
    label: string,
    kwh: number,
    seconds: number,
    cost: number,
    ink: string,
  ) => {
    const rows: [LineArt, string][] = [
      [ClockIcon, `${Math.round(seconds / 60)} min`],
    ];
    if (kwh > 0) rows.unshift([ZapIcon, `${num(kwh, 1)} kWh`]);
    if (cost > 0) rows.push([BanknoteIcon, money(cost, sym, 1)]);
    return (
      <View style={[styles.column, { backgroundColor: t.tileRaised }]}>
        <Text style={eyebrow}>{label}</Text>
        {rows.map(([icon, text]) => (
          <View key={text} style={styles.stat}>
            <LineIcon icon={icon} size={16} color={t.onSurfaceVariant} />
            <Text style={[styles.tabular, { color: ink, fontSize: fs.label }]}>
              {text}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <WCard
      icon={ChartNoAxesColumnIcon}
      fold="never"
      title={tr('trip.route_compare.title')}
    >
      {average > 0 && energy > 0 && (
        <View
          style={[
            styles.banner,
            { backgroundColor: better ? t.primarySoft : t.warningSoft },
          ]}
        >
          {usual?.pct !== 0 && (
            <LineIcon
              icon={better ? TrendingDownIcon : TrendingUpIcon}
              size={20}
              color={bannerInk}
            />
          )}
          <View style={styles.flex}>
            <Text
              style={[styles.bold, { color: bannerInk, fontSize: fs.label }]}
            >
              {usual?.text ??
                tr(`trip.route_compare.${better ? 'less' : 'more'}_energy`, {
                  pct: num(pct, 0),
                })}
            </Text>
            <Text
              style={[
                styles.rank,
                { color: t.onSurfaceVariant, fontSize: fs.caption },
              ]}
            >
              {tr('trip.route_compare.rank', { rank, total: count + 1 })}
            </Text>
          </View>
        </View>
      )}
      <View style={styles.columns}>
        {column(
          tr('trip.route_compare.this_trip'),
          energy,
          trip.durationSeconds || 0,
          trip.tripCost || 0,
          t.onSurface,
        )}
        {column(
          tr('trip.route_compare.route_avg'),
          average,
          stats.avgDurationSeconds || 0,
          stats.avgCost || 0,
          t.onSurfaceVariant,
        )}
      </View>
      {others.length >= 2 && (
        <View style={styles.trend}>
          <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
            {tr('trip.route_compare.energy_trend')}
          </Text>
          <Sparkline
            values={[...others].reverse().map(tripEnergy).concat(energy)}
            height={40}
            color={t.primary}
          />
        </View>
      )}
      {best !== undefined && (
        <View style={styles.mapButton}>
          <WButton
            secondary
            full
            label={tr('trip.route_compare.compare_map')}
            onPress={() => setMap(v => !v)}
          />
        </View>
      )}
      {map && <CompareMap ids={{ current: trip.id, best, worst }} />}
      <Text style={[eyebrow, styles.listHead]}>
        {tr('trip.route_compare.trips_on_route', { count })}
      </Text>
      {others.slice(0, 5).map((x, i) => {
        const e = tripEnergy(x);
        const cost = x.tripCost || 0;
        return (
          <Pressable
            key={String(x.id)}
            accessibilityRole="button"
            onPress={() => onOpen(x.id)}
            style={[
              styles.row,
              { minHeight: sizes.button.height > 48 ? 56 : 44 },
              i > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
            ]}
          >
            <Text
              style={{ color: t.onSurfaceVariant, fontSize: fs.label }}
            >{`${shortDay(x.startTime)}, ${timeOfDay(x.startTime)}`}</Text>
            {x.id === best && (
              <View style={[styles.best, { backgroundColor: t.primarySoft }]}>
                <Text
                  style={[
                    styles.bold,
                    { color: t.primary, fontSize: fs.caption },
                  ]}
                >
                  {tr('trip.route_legend_best')}
                </Text>
              </View>
            )}
            <Text
              style={[
                styles.amount,
                { color: t.onSurface, fontSize: fs.label },
              ]}
            >
              {e > 0 ? `${num(e, 1)} kWh` : '--'}
              {cost > 0 ? ` · ${money(cost, sym, 0)}` : ''}
            </Text>
            <LineIcon
              icon={ChevronRightIcon}
              size={16}
              color={t.onSurfaceVariant}
            />
          </Pressable>
        );
      })}
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
  banner: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  rank: { marginTop: 2 },
  columns: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  column: { flex: 1, minWidth: 0, padding: 12, borderRadius: 10 },
  eyebrow: {
    marginBottom: 8,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  trend: { gap: 4, marginBottom: 8 },
  mapButton: { marginTop: 4, marginBottom: 12 },
  map: { borderRadius: 12, overflow: 'hidden' },
  mapNote: {
    height: 300,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
    marginBottom: 12,
  },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 4, borderRadius: 2 },
  listHead: { marginTop: 4, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  best: {
    marginStart: 8,
    paddingVertical: 1,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  amount: {
    flex: 1,
    marginHorizontal: 12,
    textAlign: END,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
