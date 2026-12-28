// Shared: Trips: the Trips / Stats / Settings tabs, and an opened trip laid over the list so the list keeps
// its place.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { Trip, TripWindow } from '@api/endpoints/trip';
import { groupByDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import PageTabs from '@components/layout/PageTabs';
import { useWebTokens } from '@theme/webTokens';
import SignInCard from '@auth/SignInCard';
import SettingsTab from './SettingsTab';
import StatsTab from './stats/StatsTab';
import { askDeleteTrip } from './tripActions';
import TripDetail from './detail/TripDetail';
import { unitsFrom } from '@lib/tripFormat';
import TripsTab from './list/TripsTab';
import { useSavedTab } from '@hooks/savedTab';
import { patchTripConfig } from '@hooks/useTripConfig';
import { useTripList } from './list/useTripList';
import TabPane from '@components/layout/TabPane';
import { useOpened } from '@hooks/useOpened';

const TABS = ['trips', 'stats', 'settings'] as const;
type TabId = (typeof TABS)[number];

export default function TripsScreen({ header }: { header: React.ReactNode }) {
  const t = useWebTokens();
  const navigation = useNavigation();
  const route = useRoute();
  const params = route.params as { id?: Trip['id']; tab?: string } | undefined;
  const linked = params?.id;
  const [tab, setTab, pressTab] = useSavedTab<TabId>('trips', TABS);
  /** The Dashboard's Calibrate link: the dialog opens once the range is read. */
  const [calibrate, setCalibrate] = useState(false);
  const [window, setWindow] = useState<TripWindow>({ days: 7 });
  const list = useTripList(window);
  const { retry } = list;
  const units = useMemo(() => unitsFrom(list.config), [list.config]);

  // Links call the Settings tab by its old name.
  useEffect(() => {
    if (params?.tab === 'storage') setTab('settings');
    if (params?.tab !== 'calibrate-range') return;
    setTab('stats');
    setCalibrate(true);
    navigation.setParams({ tab: undefined } as never);
  }, [params, navigation, setTab]);

  // Previous and Next follow the order on screen.
  const order = useMemo(
    () => groupByDay(list.trips, x => x.startTime).flatMap(g => g.items),
    [list.trips],
  );
  const { open, show, gone, at, previous, next } = useOpened<Trip['id']>({
    first: linked,
    ids: order.map(x => x.id),
    hasMore: list.hasMore,
    loading: list.loadingMore,
    loadMore: list.loadMore,
  });
  useEffect(() => {
    if (linked !== undefined) show(linked);
  }, [linked, show]);

  const remove = useCallback(
    async (id: Trip['id']) => {
      if (!(await askDeleteTrip(id))) return;
      gone(id);
      retry();
    },
    [retry, gone],
  );

  const top = useMemo(
    () => (
      <>
        {header}
        <PageTabs<TabId>
          tabs={[
            { id: 'trips', label: tr('trip.tab_trips') },
            { id: 'stats', label: tr('trip.tab_stats') },
            { id: 'settings', label: tr('common.settings') },
          ]}
          active={tab}
          onChange={id => {
            show(null);
            pressTab(id);
          }}
        />
      </>
    ),
    [header, tab, show, pressTab],
  );

  return (
    <View style={styles.flex}>
      {tab === 'trips' ? (
        <TripsTab
          header={top}
          list={list}
          units={units}
          window={window}
          onWindow={setWindow}
          onOpen={show}
          onDelete={remove}
        />
      ) : (
        <ScrollView
          style={[styles.flex, { backgroundColor: t.body }]}
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          {top}
          <TabPane
            id={tab}
            style={[styles.body, { paddingHorizontal: sizes.pagePadH }]}
          >
            {list.status === 'signin' ? (
              <SignInCard onSignedIn={retry} />
            ) : tab === 'stats' ? (
              <StatsTab
                trips={list.trips}
                units={units}
                calibrate={calibrate}
                onCalibrate={() => setCalibrate(false)}
              />
            ) : (
              <SettingsTab
                config={list.config}
                failed={list.configFailed}
                onSaved={patchTripConfig}
                onReload={retry}
              />
            )}
          </TabPane>
        </ScrollView>
      )}
      {open !== null && (
        <View style={StyleSheet.absoluteFill}>
          <TripDetail
            key={String(open)}
            id={open}
            row={order[at]}
            units={units}
            tankL={list.config?.tankCapacityL || 0}
            top={top}
            onBack={() => show(null)}
            onPrevious={previous}
            onNext={next}
            onOpen={show}
            onDelete={remove}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { paddingTop: 16 },
});
