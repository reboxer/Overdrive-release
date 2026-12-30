// Shared: "Your driving" in Simple: the score of the last 30 days and the range this driver gets.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { getDrivingDna, getTripRange } from '@api/endpoints/trip';
import { BigCard, BigRow } from '@components/rows/BigRows';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { dist, num, type Units } from '@lib/tripFormat';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';

export default function Driving({
  units,
  moving,
}: {
  units: Units;
  /** On the way, or just parked: the range read before that is out of date. */
  moving: boolean;
}) {
  const t = usePageColors();
  const { data: dna } = useRead(['trips', 'dna'], getDrivingDna);
  const { data: reply } = useRead(['trips', 'range'], getTripRange);
  const score = (dna?.overall || 0) > 0 && `${num(dna!.overall!)} /100`;
  // A hybrid's range is with its petrol, when the car knows both.
  const km = !moving && (reply?.range?.predictedRangeKm || 0) > 0;
  const range =
    km && dist(reply!.totalRangeKm || reply!.range!.predictedRangeKm!, units);
  if (!score && !range) return null;
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.head, { color: t.onSurfaceVariant }]}
      >
        {tr('trip.simple.driving')}
      </Text>
      <BigCard>
        {!!score && (
          <BigRow
            first
            name={tr('trip.simple.score')}
            note={tr('trip.simple.score_hint')}
            value={score}
          />
        )}
        {!!range && (
          <BigRow
            first={!score}
            name={tr('trip.simple.range')}
            // Without a learned petrol range, that sum is mostly the car's own figure.
            note={
              reply?.totalRangeKm && !reply.fuelRange
                ? undefined
                : tr('trip.simple.range_hint')
            }
            value={range}
          />
        )}
      </BigCard>
    </>
  );
}

const styles = StyleSheet.create({
  head: {
    marginHorizontal: 4,
    marginBottom: -4,
    fontSize: sizes.fs.body,
    fontWeight: '600',
  },
});
