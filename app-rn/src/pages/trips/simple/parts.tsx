// Shared: the Simple page's figures, and its rows of trips.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Trip } from '@api/endpoints/trip';
import LineIcon from '@components/icons/LineIcon';
import { ChevronRightIcon } from '@components/icons/lucide';
import { useCompact } from '@components/layout/layout';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { duration, type Units } from '@lib/tripFormat';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import { costOf, energyOf, petrolOf, simpleDist, type Figure } from './figures';

export function Cell({
  figure: { value, unit, label },
  half,
}: {
  figure: Figure;
  /** Two in a row. */
  half: boolean;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const color = t.onSurfaceVariant;
  return (
    <View style={[styles.cell, half && styles.half]}>
      <Text
        style={[
          styles.figure,
          { color: t.onSurface, fontSize: phone ? 18 : 20 },
        ]}
      >
        {value}
        {!!unit && (
          <Text style={{ color, fontSize: phone ? 12 : sizes.fs.label }}>
            {` ${unit}`}
          </Text>
        )}
      </Text>
      <Text style={{ color, fontSize: sizes.fs.label }}>{label}</Text>
    </View>
  );
}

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
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(trip.id)}
      style={({ pressed }) => [
        styles.row,
        phone && styles.rowPhone,
        !first && [styles.line, { borderTopColor: t.hairline }],
        pressed && { backgroundColor: t.press },
      ]}
    >
      <Text style={[phone ? styles.timePhone : styles.time, dim]}>
        {timeOfDay(trip.startTime)}
      </Text>
      <View style={styles.fill}>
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
      </View>
      <LineIcon icon={ChevronRightIcon} size={22} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

/** One day's trips. */
export function DayCard({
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
  const t = usePageColors();
  const tile = useTile();
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.day, { color: t.onSurfaceVariant }]}
      >
        {day}
      </Text>
      <View style={[styles.card, tile]}>
        {trips.map((x, i) => (
          <TripRow
            key={x.id}
            trip={x}
            units={units}
            first={i === 0}
            onOpen={onOpen}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  cell: { flexGrow: 1, flexBasis: 0, minWidth: 0, padding: 8, gap: 2 },
  half: { flexGrow: 0, flexBasis: '50%' },
  figure: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  card: { borderRadius: 20, overflow: 'hidden' },
  day: {
    marginTop: 12,
    marginBottom: 8,
    marginHorizontal: 4,
    fontSize: sizes.fs.body,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 20,
  },
  rowPhone: {
    minHeight: 72,
    paddingVertical: 10,
    paddingStart: 16,
    paddingEnd: 14,
  },
  line: { borderTopWidth: 1 },
  across: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  fill: { flex: 1, minWidth: 0 },
  time: { width: 104 },
  timePhone: { width: 72 },
  col: { width: 112 },
  bold: { fontSize: 18, fontWeight: '700' },
  small: { fontWeight: '600' },
  used: { flexShrink: 1 },
});
