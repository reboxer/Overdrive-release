// Shared: the newest trip: its route on a small map beside what it used. A tap opens it.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getTripGps, type Trip } from '@api/endpoints/trip';
import LineIcon from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import MapView, { type LatLon, type MapMarker } from '@components/map/MapView';
import { useRead } from '@hooks/useRead';
import { dayLabel, timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { duration, type Units } from '@lib/tripFormat';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import { simpleDist, tripFigures } from './figures';
import { Cell } from '@components/rows/DayRows';
import { ChevronRightIcon } from '@components/icons/lucide';

/** Enough for a map this small; an hour of driving has 18,000. */
const POINTS = 400;
const MAP_HEIGHT = { phone: 180, wide: 228 };

const end = (id: string, at: LatLon, color: string): MapMarker => ({
  id,
  at,
  size: 19,
  node: <View style={[styles.end, { backgroundColor: color }]} />,
});

function Route({ points, height }: { points: LatLon[]; height: number }) {
  const lines = useMemo(
    () => [{ points, color: '#5DDBB6', width: 5 }],
    [points],
  );
  const markers = useMemo(
    () => [
      end('start', points[0], '#22C55E'),
      end('end', points[points.length - 1], '#EF4444'),
    ],
    [points],
  );
  return (
    <MapView
      bare
      lines={lines}
      markers={markers}
      height={height}
      padding={28}
    />
  );
}

export default function LastTrip({
  trip,
  units,
  onOpen,
}: {
  trip: Trip;
  units: Units;
  onOpen: (id: Trip['id']) => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  const phone = useCompact();
  const [tall, setTall] = useState(0);
  const { data: points } = useRead(['tripRoute', trip.id], signal =>
    getTripGps(trip.id, signal, POINTS),
  );
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(trip.id)}
      style={({ pressed }) => [
        styles.card,
        tile,
        !phone && styles.side,
        pressed && { backgroundColor: t.press },
      ]}
    >
      {points && points.length > 1 && (
        // The card is the only thing to tap.
        <View
          pointerEvents="none"
          aria-hidden
          style={[!phone && styles.half, { backgroundColor: t.well }]}
        >
          <Route
            points={points}
            height={phone ? MAP_HEIGHT.phone : Math.max(MAP_HEIGHT.wide, tall)}
          />
        </View>
      )}
      <View
        onLayout={e => setTall(Math.round(e.nativeEvent.layout.height))}
        style={[styles.text, !phone && styles.half]}
      >
        <View style={styles.head}>
          <View style={styles.half}>
            <Text style={small}>
              {tr('trip.simple.last_trip', {
                when: `${dayLabel(trip.startTime)}, ${timeOfDay(
                  trip.startTime,
                )}`,
              })}
            </Text>
            <Text style={[styles.title, { color: t.onSurface }]}>
              {simpleDist(trip.distanceKm || 0, units)}
              {' · '}
              {duration(trip.durationSeconds)}
            </Text>
          </View>
          <LineIcon
            icon={ChevronRightIcon}
            size={22}
            color={t.onSurfaceVariant}
          />
        </View>
        <View style={styles.cells}>
          {tripFigures(trip, units).map(x => (
            <Cell key={x.label} half figure={x} />
          ))}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden' },
  side: { flexDirection: 'row', alignItems: 'center' },
  half: { flex: 1, minWidth: 0 },
  text: { paddingVertical: 16, paddingHorizontal: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  title: { marginTop: 2, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  cells: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -8 },
  end: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
});
