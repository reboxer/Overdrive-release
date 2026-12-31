// Shared: the Trips tab: period filters, Period Summary, then the trips grouped by day.
import LineIcon from '@components/icons/LineIcon';
import { usePagePad } from '@components/layout/layout';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import {
  FlashList,
  type FlashListRef,
  type ListRenderItem,
} from '@shopify/flash-list';
import type { ParkingSession } from '@api/endpoints/parking';
import {
  getTripTimes,
  saveTripConfig,
  tripsExportPath,
  type Trip,
  type TripWindow,
} from '@api/endpoints/trip';
import { useNavigation } from '@react-navigation/native';
import { saveAndTell } from '@hooks/saveAndTell';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import CustomRange from '@components/calendar/CustomRange';
import PeriodFilters from '@components/calendar/PeriodFilters';
import WButton from '@components/buttons/WButton';
import { useParkingStays } from './parkingStays';
import PeriodSummary from './PeriodSummary';
import TripCard from './TripCard';
import { summaryTiles, type Units } from '@lib/tripFormat';
import { useTripLayout } from '../tripLayout';
import type { TripList } from './useTripList';
import { groupByDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import Skeleton from '@components/feedback/Skeleton';
import { useRise } from '@components/motion/useRise';
import { usePageColors } from '@theme/colors';
import { RouteIcon } from '@components/icons/lucide';

const PERIODS = [7, 14, 30].map(value => ({
  value,
  get label() {
    return tr(`trip.filter.days_${value}`);
  },
}));

type Row =
  | { kind: 'filters' }
  | { kind: 'range' }
  | { kind: 'summary' }
  | { kind: 'day'; label: string; first: boolean }
  | { kind: 'trip'; trip: Trip; afterDay: boolean }
  | { kind: 'skeleton'; n: number }
  | { kind: 'empty' }
  | { kind: 'error' }
  | { kind: 'more' };

function dayRows(trips: Trip[]): Row[] {
  return groupByDay(trips, x => x.startTime).flatMap((g, n): Row[] => [
    { kind: 'day', label: g.day, first: n === 0 },
    ...g.items.map((trip, i) => ({
      kind: 'trip' as const,
      trip,
      afterDay: i === 0,
    })),
  ]);
}

const rowKey = (row: Row, i: number) =>
  row.kind === 'trip'
    ? `trip-${row.trip.id}`
    : row.kind === 'day'
    ? `day-${row.label}`
    : `${row.kind}-${i}`;

interface Props {
  list: TripList;
  units: Units;
  window: TripWindow;
  onWindow: (window: TripWindow) => void;
  onOpen: (id: Trip['id']) => void;
  onDelete: (id: Trip['id']) => void;
  /** Between other things, in the new interface: the periods scroll along. */
  onePage?: boolean;
  listRef?: React.Ref<FlashListRef<Row>>;
  lead?: React.ReactElement | null;
  tail?: React.ReactElement;
}

export default function TripsTab({
  list,
  units,
  window,
  onWindow,
  onOpen,
  onDelete,
  onePage = false,
  listRef,
  lead,
  tail,
}: Props) {
  const padH = usePagePad();
  const t = usePageColors();
  const fs = sizes.fs;
  const layout = useTripLayout();
  const navigation = useNavigation();
  const [custom, setCustom] = useState('from' in window);
  const [enabling, setEnabling] = useState(false);
  const stays = useParkingStays(list.trips);
  const tiles = useMemo(
    () => summaryTiles(list.period, units),
    [list.period, units],
  );

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = onePage ? [{ kind: 'filters' }] : [];
    if (custom) out.push({ kind: 'range' });
    out.push({ kind: 'summary' });
    if (list.status === 'loading')
      return [
        ...out,
        ...[0, 1, 2].map(n => ({ kind: 'skeleton' as const, n })),
      ];
    if (list.status === 'error') return [...out, { kind: 'error' }];
    if (list.trips.length === 0) return [...out, { kind: 'empty' }];
    out.push(...dayRows(list.trips));
    if (list.hasMore) out.push({ kind: 'more' });
    return out;
  }, [list.status, list.trips, list.hasMore, custom, onePage]);

  const openStay = useCallback(
    (s: ParkingSession) =>
      navigation.navigate(...(['parking', { id: s.sessionId }] as never)),
    [navigation],
  );
  const enable = async () => {
    setEnabling(true);
    const ok = await saveTripConfig({ enabled: true });
    setEnabling(false);
    if (ok) list.retry();
    else showToast(tr('common.error'), 'error');
  };

  const pad = { paddingHorizontal: padH };

  const filters = (
    <PeriodFilters
      periods={PERIODS}
      days={!custom && 'days' in window ? window.days : null}
      onDays={days => {
        setCustom(false);
        onWindow({ days });
      }}
      onCustom={() => setCustom(c => !c)}
      layout={layout}
    />
  );
  const renderItem: ListRenderItem<Row> = useCallback(
    ({ item }) => {
      switch (item.kind) {
        case 'filters':
          return filters;
        case 'range':
          return (
            <CustomRange
              window={window}
              onApply={onWindow}
              marks={getTripTimes}
            />
          );
        case 'summary':
          return (
            <PeriodSummary
              tiles={tiles}
              layout={layout}
              head={
                <View style={styles.export}>
                  <WButton
                    quiet
                    label={tr('trip.export_csv')}
                    onPress={() =>
                      saveAndTell(
                        tripsExportPath(window),
                        'trips.csv',
                        'trip.detail',
                      )
                    }
                  />
                </View>
              }
            />
          );
        case 'day':
          return (
            <Text
              style={[
                styles.day,
                pad,
                {
                  color: t.onSurfaceVariant,
                  fontSize: layout.dayFs,
                  lineHeight: Math.ceil(layout.dayFs * 1.3),
                  marginTop: item.first ? 2 : 24,
                },
              ]}
            >
              {item.label}
            </Text>
          );
        case 'trip':
          return (
            <View style={[pad, !item.afterDay && styles.cardGap]}>
              <TripCard
                trip={item.trip}
                units={units}
                layout={layout}
                stay={stays.get(item.trip.id)}
                onOpen={onOpen}
                onDelete={onDelete}
                onStay={openStay}
              />
            </View>
          );
        case 'skeleton':
          return (
            <View style={pad}>
              <Skeleton
                style={[styles.skeleton, { backgroundColor: t.tile }]}
              />
            </View>
          );
        case 'empty':
          return (
            <View style={[styles.empty, pad]}>
              <LineIcon
                icon={RouteIcon}
                size={48}
                color={t.outline}
                strokeWidth={1.5}
              />
              <Text
                style={[
                  styles.emptyTitle,
                  { color: t.onSurface, fontSize: fs.title },
                ]}
              >
                {tr('trip.no_trips_yet')}
              </Text>
              <Text
                style={[
                  styles.emptyText,
                  { color: t.onSurfaceVariant, fontSize: fs.label },
                ]}
              >
                {tr('trip.no_trips_hint')}
              </Text>
              {!onePage && list.config?.enabled === false && (
                <View style={styles.enable}>
                  <WButton
                    label={tr('trip.enable_now')}
                    disabled={enabling}
                    onPress={enable}
                  />
                </View>
              )}
            </View>
          );
        case 'error':
          return (
            <View style={[styles.empty, pad]}>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: t.onSurface, fontSize: fs.title },
                ]}
              >
                {tr('trip.load_failed')}
              </Text>
              <Text
                style={[
                  styles.emptyText,
                  { color: t.onSurfaceVariant, fontSize: fs.label },
                ]}
              >
                {list.error}
              </Text>
              <Pressable
                onPress={list.retry}
                style={[
                  styles.more,
                  {
                    backgroundColor: t.secondaryContainer,
                    minHeight: sizes.button.height,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.moreText,
                    { color: t.onSecondaryContainer, fontSize: layout.moreFs },
                  ]}
                >
                  {tr('common.retry')}
                </Text>
              </Pressable>
            </View>
          );
        case 'more':
          return (
            <View style={pad}>
              <Pressable
                accessibilityRole="button"
                onPress={list.loadMore}
                disabled={list.loadingMore}
                style={[
                  styles.more,
                  {
                    backgroundColor: t.secondaryContainer,
                    minHeight: sizes.button.height,
                  },
                ]}
              >
                {list.loadingMore ? (
                  <Spinner instant color={t.onSecondaryContainer} />
                ) : (
                  <Text
                    style={[
                      styles.moreText,
                      {
                        color: t.onSecondaryContainer,
                        fontSize: layout.moreFs,
                      },
                    ]}
                  >
                    {tr('trip.load_more')}
                  </Text>
                )}
              </Pressable>
            </View>
          );
      }
    },
    // pad is rebuilt from a constant, enable from what is listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      window,
      custom,
      enabling,
      stays,
      openStay,
      onWindow,
      onOpen,
      onDelete,
      list.config,
      onePage,
      layout,
      tiles,
      units,
      t,
      fs,
      list.retry,
      list.loadMore,
      list.loadingMore,
      list.error,
    ],
  );

  const trips = (
    <FlashList
      data={rows}
      extraData={renderItem}
      {...useRise(renderItem)}
      keyExtractor={rowKey}
      getItemType={row => row.kind}
      ref={listRef}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={lead}
      ListFooterComponent={tail}
      contentContainerStyle={styles.content}
    />
  );
  if (onePage) return trips;
  // Not in the list: nothing passes under the filters, so the page shows behind them.
  return (
    <View style={styles.tab}>
      {filters}
      {trips}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1, paddingTop: 12 },
  content: { paddingBottom: 32 },
  export: { alignItems: 'flex-start', marginBottom: 12 },
  day: { marginBottom: 8, marginHorizontal: 4, fontWeight: '700' },
  cardGap: { marginTop: 10 },
  skeleton: { height: 96, borderRadius: 20, marginBottom: 10, opacity: 0.6 },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyTitle: { marginTop: 16, fontWeight: '600' },
  enable: { marginTop: 20 },
  emptyText: { marginTop: 6, textAlign: 'center' },
  more: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    marginTop: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  moreText: { fontWeight: '600' },
});
