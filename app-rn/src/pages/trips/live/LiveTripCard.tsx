// Shared: the trip under way on the period's tiles: its distance, time, energy and cost so far.
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import type { LiveTrip } from '@api/endpoints/trip';
import { useUiMode } from '@hooks/uiMode';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import {
  dist,
  distUnit,
  duration,
  money,
  num,
  perUnit,
  volumeText,
  type SummaryTile,
  type Units,
} from '@lib/tripFormat';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import PeriodSummary from '../list/PeriodSummary';
import { batteryText, MIN_AVERAGE_KM } from '../simple/figures';
import type { TripLayout } from '../tripLayoutTypes';

function Dot({ still }: { still: boolean }) {
  const t = usePageColors();
  const glow = useSharedValue(1);
  useEffect(() => {
    glow.set(
      still
        ? 1
        : withRepeat(
            withTiming(0.35, { duration: 1000 }),
            -1,
            true,
            undefined,
            ReduceMotion.System,
          ),
    );
    return () => cancelAnimation(glow);
  }, [glow, still]);
  const fade = useAnimatedStyle(() => ({ opacity: glow.get() }));
  return (
    <Animated.View
      style={[
        styles.dot,
        { backgroundColor: still ? t.onSurfaceVariant : t.online },
        fade,
      ]}
    />
  );
}

function tilesOf(
  x: LiveTrip,
  u: Units,
  ui: { newInterface: boolean; advanced: boolean },
): SummaryTile[] {
  const cur = x.currency || u.currency;
  const unit = distUnit(u);
  const perDist = perUnit(x.costPerKm || 0, u);
  // A hybrid's engine may have driven part of the way.
  const electric = x.engineRan === false || (!x.isPhev && x.engineRan == null);
  const average =
    electric && (x.whPerKm || 0) > 0 && (x.distanceKm || 0) >= MIN_AVERAGE_KM;
  const tiles: (SummaryTile | false | undefined)[] = [
    {
      key: 'cost',
      value: priced(x) ? money(x.cost || 0, cur) : '--',
      label: tr('trip.live.cost'),
    },
    {
      key: 'distance',
      value: dist(x.distanceKm || 0, u, 1),
      label: tr('trip.live.distance'),
    },
    {
      key: 'time',
      value:
        (x.durationSeconds || 0) >= 60
          ? duration(x.durationSeconds)
          : tr('trip.live.just_started'),
      label: tr('trip.live.time'),
    },
    {
      key: 'kwh',
      value: (x.energyKwh || 0) > 0 ? num(x.energyKwh!, 1) : '--',
      label: tr('trip.summary.kwh'),
    },
    ui.newInterface && {
      key: 'average',
      value: average ? num(perUnit(x.whPerKm! / 10, u), 1) : '--',
      label: `kWh/100${unit}`,
    },
    ui.newInterface && {
      key: 'battery',
      value:
        (x.socStart || 0) > 0 && (x.socNow || 0) > 0
          ? batteryText(x.socStart!, x.socNow!)
          : '--',
      label: tr('trip.simple.battery'),
    },
    x.isPhev && {
      key: 'fuel',
      value: (x.litres || 0) > 0 ? volumeText(x.litres!, u) : '--',
      label: tr('trip.summary.litres'),
    },
    (!ui.newInterface || ui.advanced) && {
      key: 'per',
      value: priced(x) && perDist > 0 ? money(perDist, cur) : '--',
      label: tr('trip.live.per_dist', { unit }),
    },
  ];
  return tiles.filter(x => !!x);
}

const priced = (x: LiveTrip) =>
  (x.cost || 0) > 0 ||
  (x.electricityRate || 0) > 0 ||
  (x.fuelPricePerL || 0) > 0;

function split(x: LiveTrip, u: Units): string {
  if (!priced(x)) return tr('trip.live.no_rate');
  if (!x.isPhev || !((x.fuelCost || 0) > 0)) return '';
  const cur = x.currency || u.currency;
  return tr('trip.live.split', {
    electric: money(x.electricCost || 0, cur),
    fuel: money(x.fuelCost!, cur),
  });
}

export default function LiveTripCard({
  trip,
  units,
  layout,
}: {
  trip: LiveTrip;
  units: Units;
  layout: TripLayout;
}) {
  const t = usePageColors();
  const ui = useUiMode();
  const parked = trip.parked === true;
  const note = split(trip, units);
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.caption };
  return (
    <PeriodSummary
      label={tr('trip.live.title')}
      tiles={tilesOf(trip, units, ui)}
      layout={layout}
      head={
        <View style={styles.head}>
          <Dot still={parked} />
          <Text style={[styles.title, { color: t.onSurface }]}>
            {tr(parked ? 'trip.live.title_parked' : 'trip.live.title')}
          </Text>
          {!!trip.startTime && (
            <Text style={[styles.since, small]}>
              {tr('trip.live.since', { time: timeOfDay(trip.startTime) })}
            </Text>
          )}
        </View>
      }
      foot={!!note && <Text style={[styles.note, small]}>{note}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  dot: { width: 10, height: 10, borderRadius: 5, marginEnd: 8 },
  title: { flex: 1, fontSize: 16, fontWeight: '600' },
  since: { paddingStart: 8, fontWeight: '500' },
  note: { marginTop: 8 },
});
