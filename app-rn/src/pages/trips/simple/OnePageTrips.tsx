// Shared: Trips in the new interface, on one page: the last trip and the period, one line per trip, then the settings.
// Advanced shows the classic list and the driving stats in their place.
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import {
  saveTripConfig,
  type Trip,
  type TripWindow,
} from '@api/endpoints/trip';
import WButton from '@components/buttons/WButton';
import { PageLookContext } from '@components/cards/changed';
import Skeleton from '@components/feedback/Skeleton';
import { usePagePad } from '@components/layout/layout';
import AdvancedTile from '@components/rows/AdvancedTile';
import { BigCard, FixRow } from '@components/rows/BigRows';
import { useLinkedTab } from '@hooks/savedTab';
import { patchTripConfig } from '@hooks/useTripConfig';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { groupByDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import type { Units } from '@lib/tripFormat';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import TripsTab from '../list/TripsTab';
import type { TripList } from '../list/useTripList';
import LiveTripCard from '../live/LiveTripCard';
import type { Live } from '../live/useLiveTrip';
import SettingsTab from '../SettingsTab';
import StatsTab from '../stats/StatsTab';
import { useTripLayout } from '../tripLayout';
import Driving from './Driving';
import LastTrip from './LastTrip';
import { DayTrips } from './parts';
import PeriodCard from './PeriodCard';

const LOOK = { onePage: true, changed: [], revealed: false };
const LINKS = ['stats', 'settings', 'storage', 'calibrate-range'];

/** What stops the page, with the button that helps. */
function Stopped({ list }: { list: TripList }) {
  const [saving, setSaving] = useState(false);
  const off = list.config?.enabled === false;
  const failed = !off && list.status === 'error';
  if (!off && !failed) return null;
  const enable = async () => {
    setSaving(true);
    const ok = await saveTripConfig({ enabled: true });
    setSaving(false);
    if (!ok) {
      showToast(tr('common.error'), 'error');
      return;
    }
    patchTripConfig({ enabled: true });
    // Off since the car started, there was no trip to read: there is now.
    list.retry();
  };
  return (
    <BigCard>
      <View style={styles.stopped}>
        <FixRow
          text={tr(`trip.simple.${off ? 'off' : 'load_failed'}`)}
          button={tr(off ? 'trip.enable_now' : 'common.retry')}
          disabled={saving}
          onPress={off ? enable : list.retry}
        />
      </View>
    </BigCard>
  );
}

interface Props {
  list: TripList;
  live: Live;
  units: Units;
  window: TripWindow;
  onWindow: (window: TripWindow) => void;
  onOpen: (id: Trip['id']) => void;
  onDelete: (id: Trip['id']) => void;
  calibrate: boolean;
  onCalibrate: () => void;
}

export default function OnePageTrips(props: Props) {
  const { list, live, units, window, onWindow, onOpen } = props;
  const t = usePageColors();
  const pad = usePagePad();
  const layout = useTripLayout();
  const simple = useUiMode(isSimple);
  const scroll = useRef<FlashListRef<unknown>>(null);
  /** Counts the times the electricity rate was asked for. */
  const [rate, setRate] = useState(0);
  const moving = !!live.trip || live.ended;
  // A picked range has no last trip, and on the way the live card leads.
  const last = 'days' in window && !moving ? list.trips[0] : undefined;
  const days = useMemo(
    () =>
      simple
        ? groupByDay(
            list.trips.filter(x => x !== last),
            x => x.startTime,
          )
        : [],
    [simple, list.trips, last],
  );
  const toEnd = () => scroll.current?.scrollToEnd({ animated: false });
  useLinkedTab(LINKS, () => {
    // The settings are the last thing on the page; they show once they are read.
    setTimeout(toEnd, 600);
  });

  const sides = { paddingHorizontal: pad };
  const lead = (
    <View style={[styles.stack, styles.lead, sides]}>
      {live.trip && (
        <View style={{ marginHorizontal: -pad, marginBottom: -24 }}>
          <LiveTripCard trip={live.trip} units={units} layout={layout} />
        </View>
      )}
      <Stopped list={list} />
      {last && <LastTrip trip={last} units={units} onOpen={onOpen} />}
      {simple && list.status !== 'error' && (
        <PeriodCard
          list={list}
          units={units}
          window={window}
          onWindow={onWindow}
          onRate={() => {
            setRate(n => n + 1);
            // Once its card has unfolded.
            setTimeout(toEnd, 340);
          }}
        />
      )}
      {simple && list.status === 'loading' && (
        <>
          <Skeleton style={[styles.waiting, { backgroundColor: t.tile }]} />
          <Skeleton style={[styles.waiting, { backgroundColor: t.tile }]} />
        </>
      )}
      {simple && list.status === 'ready' && !list.trips.length && (
        <Text style={[styles.none, { color: t.onSurfaceVariant }]}>
          {tr('trip.simple.none')}
        </Text>
      )}
    </View>
  );
  const tail = (
    <PageLookContext.Provider value={LOOK}>
      <View style={[styles.stack, styles.tail, sides]}>
        {simple && list.hasMore && (
          <WButton
            secondary
            label={tr('trip.load_more')}
            disabled={list.loadingMore}
            onPress={list.loadMore}
          />
        )}
        {simple ? (
          <Driving units={units} moving={moving} />
        ) : (
          <StatsTab
            trips={list.trips}
            period={list.period}
            units={units}
            calibrate={props.calibrate}
            onCalibrate={props.onCalibrate}
          />
        )}
        {/* Not read from the car, its switches would show made-up values. */}
        {list.config && (
          <SettingsTab
            config={list.config}
            failed={false}
            askRate={rate}
            onSaved={patchTripConfig}
            onReload={list.retry}
          />
        )}
        {/* This page shows information rather than options. */}
        <AdvancedTile
          name={tr('trip.simple.charts')}
          note={tr('trip.simple.charts_hint')}
        />
      </View>
    </PageLookContext.Provider>
  );
  if (!simple)
    return (
      <TripsTab
        {...props}
        onePage
        listRef={scroll as never}
        lead={lead}
        tail={tail}
      />
    );
  return (
    <FlashList
      ref={scroll as never}
      data={days}
      keyExtractor={x => x.day}
      renderItem={({ item }) => (
        <View style={sides}>
          <DayTrips
            day={item.day}
            trips={item.items}
            units={units}
            onOpen={onOpen}
          />
        </View>
      )}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={lead}
      ListFooterComponent={tail}
      contentContainerStyle={styles.page}
    />
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 32 },
  stack: { gap: 12 },
  lead: { paddingTop: 16 },
  tail: { paddingTop: 16 },
  stopped: { marginTop: 16 },
  waiting: { height: 96, borderRadius: 20, opacity: 0.6 },
  none: { marginVertical: 12, marginHorizontal: 4, fontSize: sizes.fs.body },
});
