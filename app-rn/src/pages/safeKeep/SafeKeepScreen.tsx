// Shared: SafeKeep: copies of clips, trips and settings on the person's own storage.
import React from 'react';
import { StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useUiMode } from '@hooks/uiMode';
import { useOnMount } from '@hooks/useOnMount';
import { useLinkedTab } from '@hooks/savedTab';
import { useRead } from '@hooks/useRead';
import LoadFailed from '@components/feedback/LoadFailed';
import { useFold } from '@components/cards/fold';
import OnePage from '@components/layout/OnePage';
import TabbedPage from '@components/layout/TabbedPage';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import ActivityTab, {
  CheckCard,
  QueueCard,
  RestoreCard,
  useQueue,
} from './ActivityTab';
import BackupTab, { BackupCard } from './BackupTab';
import LimitsTab from './LimitsTab';
import LinkDialog from './LinkDialog';
import OverviewTab, { StatusCard } from './OverviewTab';
import { sk } from '@features/safeKeep/safeKeepText';
import {
  loadSafeKeep,
  openTab,
  pollSafeKeep,
  useSafeKeep,
  type SafeKeepTab,
} from './safeKeepStore';
import SimplePage, { NotLoaded } from './SimplePage';
import StorageTab from './StorageTab';
import { saveTab } from '@hooks/savedTab';
import TestDialog from './TestDialog';
import Skeleton from '@components/feedback/Skeleton';

const NO_LIST = { rows: [] };

const TABS: Record<SafeKeepTab, React.ComponentType> = {
  overview: OverviewTab,
  storage: StorageTab,
  backup: BackupTab,
  limits: LimitsTab,
  activity: ActivityTab,
};

function Dialogs() {
  const dialog = useSafeKeep(s => s.dialog);
  if (dialog?.kind === 'test')
    return <TestDialog key={dialog.n} id={dialog.id} />;
  if (dialog?.kind === 'link')
    return (
      <LinkDialog key={dialog.n} type={dialog.type} params={dialog.params} />
    );
  return null;
}

function reload() {
  useSafeKeep.setState({ page: 'loading' });
  loadSafeKeep();
}

function Loading() {
  const t = usePageColors();
  return <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />;
}

/** What the page reads while it is open; at once when it shows other things. */
function usePolling(fast: boolean, queue: boolean, shown: string) {
  const on = useSafeKeep(s => !!s.status.enabled);
  useRead(['safeKeep', shown, on, queue], () => pollSafeKeep(queue), {
    every: on && fast ? 3000 : 15000,
  });
  // Coming back later shows what changed elsewhere.
  useOnMount(() => {
    if (useSafeKeep.getState().page === 'ready') loadSafeKeep();
  });
}

function Tabs() {
  const { page, tab } = useSafeKeep(
    useShallow(s => ({ page: s.page, tab: s.tab })),
  );
  useLinkedTab(Object.keys(TABS) as SafeKeepTab[], openTab);
  usePolling(tab === 'overview' || tab === 'storage', tab === 'activity', tab);
  const queue = useQueue();
  const Tab = TABS[tab];
  return (
    <TabbedPage<SafeKeepTab>
      tabs={(Object.keys(TABS) as SafeKeepTab[]).map(id => ({
        id,
        label: sk(`tab_${id}`),
      }))}
      active={tab}
      long={tab === 'activity' && page === 'ready' ? queue : NO_LIST}
      onChange={id => {
        saveTab('safekeep', id);
        openTab(id);
      }}
    >
      {page === 'loading' ? (
        <Loading />
      ) : page === 'error' ? (
        <WCard>
          <LoadFailed text={sk('load_failed')} onRetry={reload} />
        </WCard>
      ) : (
        <Tab />
      )}
    </TabbedPage>
  );
}

function OneSafeKeep() {
  const { page, running } = useSafeKeep(
    useShallow(s => ({
      page: s.page,
      running: !!s.status.enabled && !!s.config.destinations?.length,
    })),
  );
  const advanced = useUiMode(s => s.advanced);
  const uploads = useFold(sk('queue_title'), true);
  usePolling(true, advanced && uploads.open, 'one page');
  const bodies: Record<SafeKeepTab, React.ReactNode> = {
    overview: running && <StatusCard />,
    storage: <StorageTab />,
    backup: <BackupCard />,
    limits: <LimitsTab />,
    activity: (
      <>
        <QueueCard fold={uploads} />
        <CheckCard />
        <RestoreCard />
      </>
    ),
  };
  return (
    <OnePage
      noteOnly
      top={
        page === 'loading' ? (
          <Loading />
        ) : page === 'error' ? (
          <NotLoaded onRetry={reload} />
        ) : (
          <SimplePage />
        )
      }
      sections={
        advanced && page === 'ready'
          ? (Object.keys(bodies) as SafeKeepTab[])
              .filter(id => bodies[id])
              .map(id => ({ id, title: sk(`tab_${id}`), body: bodies[id] }))
          : []
      }
    />
  );
}

export default function SafeKeepScreen() {
  const onePage = useUiMode(s => s.newInterface);
  return (
    <>
      {onePage ? <OneSafeKeep /> : <Tabs />}
      <Dialogs />
    </>
  );
}

const styles = StyleSheet.create({
  skeleton: { height: 200, borderRadius: 20 },
});
