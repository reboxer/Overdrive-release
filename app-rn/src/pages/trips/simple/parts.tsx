// Shared: the Simple page's rows of trips.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Trip } from '@api/endpoints/trip';
import { useCompact } from '@components/layout/layout';
import { DayCard, DayRow } from '@components/rows/DayRows';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { duration, type Units } from '@lib/tripFormat';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { costOf, energyOf, petrolOf, simpleDist } from './figures';

function TripRow({
  trip,
  units: u,
  first,
  onOpen,
}: {
  trip: Trip;
  units: Units;
  first: boolean;
  onOpen: (id: Trip['id']) => void;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const dim = {
    color: t.onSurfaceVariant,
    fontSize: phone ? 14 : sizes.fs.body,
  };
  const small = [
    styles.small,
    { color: t.onSurfaceVariant, fontSize: phone ? 12 : sizes.fs.label },
  ];
  const energy = energyOf(trip, u);
  const used = [energy, petrolOf(trip, u)].filter(x => !!x);
  const cost = costOf(trip, u);
  const plus =
    cost?.key === 'cost_no_petrol'
      ? 'plus_petrol'
      : cost?.key === 'cost_no_electricity'
      ? 'plus_electricity'
      : '';
  const line = used.length > 0 && (
    <Text
      style={[styles.used, { color: t.onSurface, fontSize: sizes.fs.body }]}
    >
      {used.map((x, i) => (
        <React.Fragment key={x.label}>
          {/* No labels here: energy that came back reads as "+0.6 kWh". */}
          {`${i ? ' · ' : ''}${x === energy && energy.back ? '+' : ''}${
            x.value
          }`}
          <Text style={small}>{` ${x.unit}`}</Text>
        </React.Fragment>
      ))}
    </Text>
  );
  return (
    <DayRow
      time={timeOfDay(trip.startTime)}
      first={first}
      onPress={() => onOpen(trip.id)}
    >
      <View style={styles.across}>
        <Text
          style={[styles.bold, !phone && styles.col, { color: t.onSurface }]}
        >
          {simpleDist(trip.distanceKm || 0, u)}
        </Text>
        <Text style={[phone ? styles.fill : styles.col, dim]}>
          {duration(trip.durationSeconds)}
        </Text>
        {!phone && <View style={styles.fill}>{line}</View>}
        {cost && (
          <Text style={[styles.bold, { color: t.onSurface }]}>
            {cost.value}
            {!!plus && (
              <Text style={small}>{` ${tr(`trip.simple.${plus}`)}`}</Text>
            )}
          </Text>
        )}
      </View>
      {phone && line}
    </DayRow>
  );
}

/** One day's trips. */
export function DayTrips({
  day,
  trips,
  units,
  onOpen,
}: {
  day: string;
  trips: Trip[];
  units: Units;
  onOpen: (id: Trip['id']) => void;
}) {
  return (
    <DayCard day={day}>
      {trips.map((x, i) => (
        <TripRow
          key={x.id}
          trip={x}
          units={units}
          first={i === 0}
          onOpen={onOpen}
        />
      ))}
    </DayCard>
  );
}

const styles = StyleSheet.create({
  across: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  fill: { flex: 1, minWidth: 0 },
  col: { width: 112 },
  bold: { fontSize: 18, fontWeight: '700' },
  small: { fontWeight: '600' },
  used: { flexShrink: 1 },
});
