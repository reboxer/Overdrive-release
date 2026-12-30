// Shared: the Cost per km gauge, from the listed trips' energy and the electricity rate.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { Trip, TripPeriod } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import {
  averageBasis,
  distUnit,
  hasSocPair,
  nominalKwh,
  num,
  perUnit,
  rateText,
  tripEnergy,
  type Units,
} from '@lib/tripFormat';
import { GaugeTile, GaugePill, Ring } from './Gauge';
import { WalletIcon } from '@components/icons/lucide';
const RING = '#F59E0B';
/** A cost per km at which the gauge is empty. */
const DEAR = 5;

/** Average kWh per km; 0 when the trips can't tell. */
function averageUse(trips: Trip[], u: Units): number {
  let energy = 0;
  let km = 0;
  for (const x of trips) {
    const drop = hasSocPair(x) ? x.socStart! - x.socEnd! : 0;
    const used =
      tripEnergy(x) || (drop > 0 ? (drop / 100) * nominalKwh(x, u) : 0);
    if (used > 0 && (x.distanceKm || 0) > 0) {
      energy += used;
      km += x.distanceKm!;
    }
  }
  return km > 0 ? energy / km : 0;
}

export default function CostCard({
  trips,
  period,
  units,
  width,
}: {
  trips: Trip[];
  period: TripPeriod | null;
  units: Units;
  width: number;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const unit = distUnit(units);
  // The same trips as the period's average, so the two agree.
  const known = averageBasis(period);
  const use = known
    ? known.km > 0
      ? known.kwh / known.km
      : 0
    : averageUse(trips, units);
  const perKm = use * units.rate;
  const has = perKm > 0;
  return (
    <GaugeTile
      icon={WalletIcon}
      title={`${tr('trip.card.cost_per')} ${unit}`}
      width={width}
    >
      <Ring share={has ? 1 - perKm / DEAR : 0} color={RING}>
        <Text
          style={[
            styles.symbol,
            {
              color: units.rate > 0 ? t.warning : t.onSurfaceVariant,
              fontWeight: units.rate > 0 ? '700' : '600',
            },
          ]}
        >
          {units.currency.trim()}
        </Text>
        <Text
          style={[
            styles.value,
            { color: has ? t.onSurface : t.onSurfaceVariant },
          ]}
        >
          {has ? num(perUnit(perKm, units), 2) : '--'}
        </Text>
        <Text
          style={[
            styles.unit,
            { color: t.onSurfaceVariant, fontSize: fs.caption },
          ]}
        >{`/${unit}`}</Text>
      </Ring>
      {has ? (
        <GaugePill
          text={tr('trip.card.cost_formula', {
            kwh: num(perUnit(use, units), 3),
            rate: rateText(units.rate, units.currency),
          }).replace('kWh/km', `kWh/${unit}`)}
          ink={t.onWarningSoft}
          back={t.warningSoft}
        />
      ) : (
        <Text
          style={[
            styles.hint,
            { color: t.onSurfaceVariant, fontSize: fs.caption },
          ]}
        >
          {tr(
            units.rate > 0 ? 'trip.card.drive_more_to_calc' : 'trip.cost_hint',
          )}
        </Text>
      )}
    </GaugeTile>
  );
}

const styles = StyleSheet.create({
  symbol: { fontSize: 20, lineHeight: 24 },
  value: {
    marginTop: 4,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unit: { marginTop: 2 },
  hint: { marginTop: 8, textAlign: 'center' },
});
