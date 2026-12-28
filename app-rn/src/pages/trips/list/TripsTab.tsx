// Shared: the Trips tab: period filters (pinned), Period Summary, then the trips grouped by day.
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import type { ParkingSession } from '@api/endpoints/parking';
import {
  getTripTimes,
  saveTripConfig,
  type Trip,
  type TripWindow,
} from '@api/endpoints/trip';
import { useNavigation } from '@react-navigation/native';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';
import CustomRange from '@components/calendar/CustomRange';
import PeriodFilters from '@components/calendar/PeriodFilters';
import WButton from '@components/buttons/WButton';
import SignInCard from '@auth/SignInCard';
import { useParkingStays } from './parkingStays';
import PeriodSummary from './PeriodSummary';
import TripCard from './TripCard';
import TripIcon from './TripIcon';
import { summaryTiles, type Units } from '@lib/tripFormat';
import { useTripLayout } from '../tripLayout';
import type { TripList } from './useTripList';
import { groupByDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import Skeleton from '@components/feedback/Skeleton';
import { useRise } from '@components/motion/useRise';

const PERIODS = [7, 14, 30].map(value => ({
  value,
  get label() {
    return tr(`trip.filter.days_${value}`);
  },
}));

type Row =
  | { kind: 'header' }
  | { kind: 'filters' }
  | { kind: 'range' }
  | { kind: 'summary' }
  | { kind: 'day'; label: string; first: boolean }
  | { kind: 'trip'; trip: Trip; afterDay: boolean }
  | { kind: 'skeleton'; n: number }
  | { kind: 'empty' }
  | { kind: 'signin' }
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
  header: React.ReactNode;
  list: TripList;
  units: Units;
  window: TripWindow;
  onWindow: (window: TripWindow) => void;
  onOpen: (id: Trip['id']) => void;
  onDelete: (id: Trip['id']) => void;
}

export default function TripsTab({
  header,
  list,
  units,
  window,
  onWindow,
  onOpen,
  onDelete,
}: Props) {
  const t = useTheme().web;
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
    const out: Row[] = [{ kind: 'header' }, { kind: 'filters' }];
    if (custom) out.push({ kind: 'range' });
    if (list.status === 'signin') return [...out, { kind: 'signin' }];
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
  }, [list.status, list.trips, list.hasMore, custom]);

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

  const pad = { paddingHorizontal: sizes.pagePadH };

  const renderItem: ListRenderItem<Row> = useCallback(
    ({ item }) => {
      switch (item.kind) {
        case 'header':
          return <View style={styles.header}>{header}</View>;
        case 'filters':
          return (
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
        case 'range':
          return (
            <CustomRange
              window={window}
              onApply={onWindow}
              marks={getTripTimes}
            />
          );
        case 'summary':
          return <PeriodSummary tiles={tiles} layout={layout} />;
        case 'day':
          return (
            <Text
              style={[
                styles.day,
                pad,
                {
                  color: t.sub,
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
              <TripIcon
                name="route"
                size={48}
                color={t.muted}
                strokeWidth={1.5}
              />
              <Text
                style={[
                  styles.emptyTitle,
                  { color: t.text, fontSize: fs.title },
                ]}
              >
                {tr('trip.no_trips_yet')}
              </Text>
              <Text
                style={[styles.emptyText, { color: t.sub, fontSize: fs.label }]}
              >
                {tr('trip.no_trips_hint')}
              </Text>
              {list.config?.enabled === false && (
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
        case 'signin':
          return <SignInCard onSignedIn={list.retry} />;
        case 'error':
          return (
            <View style={[styles.empty, pad]}>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: t.text, fontSize: fs.title },
                ]}
              >
                {tr('trip.load_failed')}
              </Text>
              <Text
                style={[styles.emptyText, { color: t.sub, fontSize: fs.label }]}
              >
                {list.error}
              </Text>
              <Pressable
                onPress={list.retry}
                style={[
                  styles.more,
                  {
                    backgroundColor: t.tabActiveBg,
                    minHeight: sizes.button.height,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.moreText,
                    { color: t.tabActiveText, fontSize: layout.moreFs },
                  ]}
                >
                  {tr('trip_briefing.retry')}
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
                    backgroundColor: t.tabActiveBg,
                    minHeight: sizes.button.height,
                  },
                ]}
              >
                {list.loadingMore ? (
                  <ActivityIndicator color={t.tabActiveText} />
                ) : (
                  <Text
                    style={[
                      styles.moreText,
                      { color: t.tabActiveText, fontSize: layout.moreFs },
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
      header,
      window,
      custom,
      enabling,
      stays,
      openStay,
      onWindow,
      onOpen,
      onDelete,
      list.config,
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

  return (
    <FlashList
      data={rows}
      extraData={renderItem}
      {...useRise(renderItem)}
      keyExtractor={rowKey}
      getItemType={row => row.kind}
      stickyHeaderIndices={[1]}
      contentContainerStyle={styles.content}
      style={{ backgroundColor: t.body }}
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 16 },
  content: { paddingBottom: 32 },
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
