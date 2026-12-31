// Shared: 7 or 30 days, and what those trips come to.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { TripWindow } from '@api/endpoints/trip';
import PillTabs from '@components/buttons/PillTabs';
import WButton from '@components/buttons/WButton';
import { useCompact } from '@components/layout/layout';
import { tr } from '@i18n/useT';
import type { Units } from '@lib/tripFormat';
import { useTile } from '@theme/surface';
import type { TripList } from '../list/useTripList';
import { useTripLayout } from '../tripLayout';
import { needsRate, periodFigures } from './figures';
import { Cell } from '@components/rows/DayRows';

/** The periods Simple offers. */
export const SIMPLE_DAYS = [7, 30];

export default function PeriodCard({
  list,
  units,
  window,
  onWindow,
  onRate,
}: {
  list: TripList;
  units: Units;
  window: TripWindow;
  onWindow: (window: TripWindow) => void;
  /** Goes to the electricity rate. */
  onRate: () => void;
}) {
  const tile = useTile();
  const phone = useCompact();
  const layout = useTripLayout();
  return (
    <View style={[styles.card, tile, phone ? styles.phone : styles.wide]}>
      <PillTabs
        options={SIMPLE_DAYS.map(value => ({
          value,
          label: tr(`trip.filter.days_${value}`),
        }))}
        value={'days' in window ? window.days : null}
        onChange={days => onWindow({ days })}
        {...layout.filter}
      />
      <View style={[styles.cells, !phone && styles.beside]}>
        {periodFigures(list.period, units).map(x => (
          <Cell key={x.label} half={phone} figure={x} />
        ))}
        {needsRate(list.period, list.config) && (
          <View style={styles.rate}>
            <WButton
              secondary
              label={tr('trip.simple.add_rate')}
              onPress={onRate}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20 },
  wide: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingStart: 8,
    paddingEnd: 20,
  },
  phone: { padding: 12, gap: 8 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  beside: { flex: 1, minWidth: 0, flexWrap: 'nowrap', marginStart: 16 },
  rate: { padding: 8 },
});
