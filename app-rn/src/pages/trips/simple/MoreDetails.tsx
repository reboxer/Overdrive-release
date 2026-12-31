// Shared: "More details" on an opened trip in Simple: its other figures; the page shows the charts under it.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Trip } from '@api/endpoints/trip';
import { useCompact } from '@components/layout/layout';
import { BigCard, BigRow } from '@components/rows/BigRows';
import { tr } from '@i18n/useT';
import type { Units } from '@lib/tripFormat';
import WatchDrive from '../detail/WatchDrive';
import { moreFigures } from './oneTrip';
import { Cell } from '@components/rows/DayRows';

export default function MoreDetails({
  trip,
  units,
  open,
  onToggle,
}: {
  trip: Trip;
  units: Units;
  open: boolean;
  onToggle: () => void;
}) {
  const phone = useCompact();
  return (
    <BigCard>
      <BigRow
        first
        name={tr('trip.simple.more')}
        note={tr('trip.simple.more_hint')}
        expanded={open}
        onPress={onToggle}
      />
      {open && (
        <View style={styles.cells}>
          {moreFigures(trip, units).map(x => (
            <View key={x.label} style={[styles.cell, phone && styles.half]}>
              <Cell half={false} figure={x} />
            </View>
          ))}
          <View style={styles.watch}>
            <WatchDrive trip={trip} />
          </View>
        </View>
      )}
    </BigCard>
  );
}

const styles = StyleSheet.create({
  cells: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // A row's own 20, less each figure's 8.
    marginHorizontal: 12,
    paddingBottom: 12,
  },
  cell: { flexDirection: 'row', width: '25%' },
  half: { width: '50%' },
  watch: { padding: 8 },
});
