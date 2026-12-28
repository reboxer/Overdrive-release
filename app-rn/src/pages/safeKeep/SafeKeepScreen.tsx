// Shared: SafeKeep: copies of clips, trips and settings on the person's own storage.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useOnMount } from '@hooks/useOnMount';
import { useLinkedTab } from '@hooks/savedTab';
import { tr } from '@i18n/useT';
import { useRead } from '@hooks/useRead';
import InfoNote from '@components/feedback/InfoNote';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import ActivityTab from './ActivityTab';
import BackupTab from './BackupTab';
import LimitsTab from './LimitsTab';
import LinkDialog from './LinkDialog';
import OverviewTab from './OverviewTab';
import SafeKeepBadge from './SafeKeepBadge';
import { sk } from './safeKeepText';
import {
  loadSafeKeep,
  openTab,
  pollSafeKeep,
  useSafeKeep,
  type SafeKeepTab,
} from './safeKeepStore';
import StorageTab from './StorageTab';
import { saveTab } from '@hooks/savedTab';
import TestDialog from './TestDialog';
import Skeleton from '@components/feedback/Skeleton';

const TABS: Record<SafeKeepTab, React.ComponentType> = {
  overview: OverviewTab,
  storage: StorageTab,
  backup: BackupTab,
  limits: LimitsTab,
  activity: ActivityTab,
};

export default function SafeKeepScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const { page, tab, status, dialog } = useSafeKeep(
    useShallow(s => ({
      page: s.page,
      tab: s.tab,
      status: s.status,
      dialog: s.dialog,
    })),
  );
  useLinkedTab(Object.keys(TABS) as SafeKeepTab[], openTab);
  const live = !!status.enabled && (tab === 'overview' || tab === 'storage');
  // Another tab shows other things: read at once.
  useRead(['safeKeep', tab, !!status.enabled], pollSafeKeep, {
    every: live ? 3000 : 15000,
  });
  // Coming back later shows what changed elsewhere, unless something here is still unsaved.
  useOnMount(() => {
    if (page === 'ready' && !useSafeKeep.getState().edited) loadSafeKeep();
  });
  const Tab = TABS[tab];
  return (
    <TabbedPage<SafeKeepTab>
      header={header}
      badge={<SafeKeepBadge />}
      tabs={(Object.keys(TABS) as SafeKeepTab[]).map(id => ({
        id,
        label: sk(`tab_${id}`),
      }))}
      active={tab}
      onChange={id => {
        saveTab('safekeep', id);
        openTab(id);
      }}
    >
      {page === 'loading' ? (
        <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
      ) : page === 'error' ? (
        <WCard>
          <InfoNote warning text={sk('load_failed')} />
          <View style={styles.retry}>
            <WButton
              secondary
              label={tr('common.retry')}
              onPress={() => {
                useSafeKeep.setState({ page: 'loading' });
                loadSafeKeep();
              }}
            />
          </View>
        </WCard>
      ) : (
        <Tab />
      )}
      {dialog?.kind === 'test' && <TestDialog key={dialog.n} id={dialog.id} />}
      {dialog?.kind === 'link' && (
        <LinkDialog key={dialog.n} type={dialog.type} params={dialog.params} />
      )}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  skeleton: { height: 200, borderRadius: 20 },
  retry: { alignItems: 'flex-start', marginTop: 12 },
});
