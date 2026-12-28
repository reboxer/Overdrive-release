// Shared: Parking: the Sessions / Settings tabs, and an opened session laid over the list so the list keeps
// its place.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { deleteParkingSession } from '@api/endpoints/parking';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { showDialog } from '@components/dialog/dialog';
import PageTabs from '@components/layout/PageTabs';
import { useWebTokens } from '@theme/webTokens';
import SignInCard from '@auth/SignInCard';
import ParkingSettingsCard from '@features/parking/ParkingSettingsCard';
import {
  loadGeo,
  loadParkingStatus,
  useParking,
} from '@features/parking/parkingStore';
import SessionDetail from './detail/SessionDetail';
import SessionsTab from './sessions/SessionsTab';
import { useSessionList } from './sessions/useSessionList';
import { useSavedTab } from '@hooks/savedTab';
import { useSignsRead } from './sessions/useSignsRead';
import TabPane from '@components/layout/TabPane';
import { useOpened } from '@hooks/useOpened';

const TABS = ['sessions', 'settings'] as const;
type TabId = (typeof TABS)[number];

/** Keeps the open session's time, energy and counts fresh. */
const REFRESH = 45000;

/** Asks first; true when the session is gone. */
async function askDelete(id: string): Promise<boolean> {
  let gone = false;
  await showDialog({
    title: tr('parking.delete'),
    message: tr('parking.delete_confirm'),
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'delete',
        label: tr('common.delete'),
        primary: true,
        danger: true,
        onPress: async () => {
          gone = await deleteParkingSession(id).catch(() => false);
          showToast(
            tr(gone ? 'parking.deleted' : 'parking.delete_failed'),
            gone ? 'success' : 'error',
          );
        },
      },
    ],
  });
  return gone;
}

export default function ParkingScreen({ header }: { header: React.ReactNode }) {
  const t = useWebTokens();
  const route = useRoute();
  const link = route.params as { id?: string } | undefined;
  const [tab, setTab, pressTab] = useSavedTab<TabId>('parking', TABS);
  const [days, setDays] = useState(30);
  const list = useSessionList(days);
  const { sessions, hasMore, loadingMore, loadMore, retry, patch } = list;
  const signs = useSignsRead(patch);

  const { open, show, gone, at, previous, next } = useOpened({
    first: link?.id,
    ids: sessions.map(s => s.sessionId),
    hasMore,
    loading: loadingMore,
    loadMore,
  });
  // The whole link, so the same session can be opened from Trips twice.
  useEffect(() => {
    if (link?.id === undefined) return;
    setTab('sessions');
    show(String(link.id));
  }, [link, setTab, show]);

  useRead(['parking', 'places'], loadGeo);
  useRead(['parking', 'status'], loadParkingStatus, { every: REFRESH });

  // Parked again, or drove off: the list has a new or changed row.
  const newest = useParking(({ status: s }) =>
    s ? `${s.current?.sessionId ?? ''}/${s.latest?.sessionId ?? ''}` : null,
  );
  const listed = useRef<string | null>(null);
  useEffect(() => {
    if (newest === null) return;
    if (listed.current !== null && listed.current !== newest) retry();
    listed.current = newest;
  }, [newest, retry]);

  const remove = async (id: string) => {
    if (!(await askDelete(id))) return;
    gone(id);
    retry();
  };

  const top = useMemo(
    () => (
      <>
        {header}
        <PageTabs<TabId>
          tabs={[
            { id: 'sessions', label: tr('parking.tab_sessions') },
            { id: 'settings', label: tr('parking.tab_settings') },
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
  const goToSettings = useCallback(() => setTab('settings'), [setTab]);

  return (
    <View style={styles.flex}>
      {tab === 'sessions' ? (
        <SessionsTab
          header={top}
          list={list}
          days={days}
          onDays={setDays}
          onOpen={show}
          onEnabled={goToSettings}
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
            ) : (
              <ParkingSettingsCard />
            )}
          </TabPane>
        </ScrollView>
      )}
      {open !== null && (
        <View style={StyleSheet.absoluteFill}>
          <SessionDetail
            key={open}
            id={open}
            row={sessions[at]}
            top={top}
            reading={signs.readingId === open}
            onBack={() => show(null)}
            onPrevious={previous}
            onNext={next}
            onReadAgain={signs.readAgain}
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
