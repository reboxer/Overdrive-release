// Shared: the Stats tab: driver score, personalized range, cost per km and the Driving DNA radar.
import React, { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  getDrivingDna,
  getTripRange,
  type RangeEstimate,
  type RangeReply,
  type Trip,
  type TripPeriod,
} from '@api/endpoints/trip';
import { queries, readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { useCompact } from '@components/layout/layout';
import { clamp } from '@lib/values';
import CostCard from './CostCard';
import DnaRadar from './DnaRadar';
import { calibrateRange, canCalibrate } from './calibrateRange';
import RangeCard from './RangeCard';
import ScoreCard from './ScoreCard';
import type { Units } from '@lib/tripFormat';

/** Tiles are at least this wide (repeat(auto-fit, minmax(220px, 1fr))). */
const RANGE = ['trips', 'range'];
const MIN_TILE = 220;

export default function StatsTab({
  trips,
  period,
  units,
  calibrate,
  onCalibrate,
}: {
  trips: Trip[];
  period: TripPeriod | null;
  units: Units;
  /** Open the range calibration as soon as the range is read. */
  calibrate: boolean;
  onCalibrate: () => void;
}) {
  const compact = useCompact();
  const gap = compact ? 12 : 16;
  const [width, setWidth] = useState(0);
  // A card whose data can't be read keeps its "drive more" state, as on the classic page.
  const { data: dna } = useRead(['trips', 'dna'], getDrivingDna);
  const { data: range } = useRead(RANGE, getTripRange);
  const setRange = (reply: RangeReply) => queries.setQueryData(RANGE, reply);
  const reloadRange = () => readAgain(RANGE);
  const openCalibrate = useEffectEvent((now: RangeEstimate) => {
    onCalibrate();
    calibrateRange(now, units, setRange, reloadRange);
  });

  useEffect(() => {
    if (!calibrate || !canCalibrate(range?.range)) return;
    openCalibrate(range.range);
  }, [calibrate, range]);

  const columns = clamp(Math.floor((width + gap) / (MIN_TILE + gap)), 1, 3);
  const tile = Math.floor((width - gap * (columns - 1)) / columns);
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <View style={[styles.grid, { gap, marginBottom: gap }]}>
          <ScoreCard dna={dna} units={units} width={tile} />
          <RangeCard
            reply={range}
            units={units}
            width={tile}
            onReply={setRange}
            onReload={reloadRange}
          />
          <CostCard trips={trips} period={period} units={units} width={tile} />
        </View>
      )}
      <DnaRadar dna={dna} units={units} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', zIndex: 1 },
});
