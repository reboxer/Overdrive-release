// Shared: the Surveillance settings page (surveillance.html): status tile with the master switch,
// General / Detection / Recording / Dashcam tabs with Apply in the tab bar. The car shows it in
// Settings → Surveillance and as the Surveillance page.
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import { ConfirmHost } from '@components/dialog/ConfirmDialog';
import LoadFailed from '@components/feedback/LoadFailed';
import PageTabs from '@components/layout/PageTabs';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import RecHero from '@features/dashcam/RecHero';
import type { GeneralLink } from './general/parts';
import DashcamTab from './DashcamTab';
import DetectionTab from './detection/DetectionTab';
import GeneralTab from './GeneralTab';
import RecordingTab from './RecordingTab';
import { tr } from '@i18n/useT';
import { saveTab, useLinkedTab } from '@hooks/savedTab';
import { isInert, surv, useSurv, type TabId } from './survStore';
import TabPane from '@components/layout/TabPane';
import { SwitchRow } from '@components/rows/controlRows';
import { ShieldIcon } from '@components/icons/lucide';

const tabs = (): { id: TabId; label: string }[] => [
  { id: 'general', label: tr('surveillance.tab_general') },
  { id: 'detection', label: tr('surveillance.tab_detection') },
  { id: 'recording', label: tr('surveillance.tab_recording') },
  { id: 'oem', label: tr('surveillance.tab_oem') },
];

const TAB_IDS: TabId[] = ['general', 'detection', 'recording', 'oem'];

type SurvLink = 'storage' | 'events' | GeneralLink;

interface Props {
  header?: React.ReactNode;
  /** Opens another page; defaults to the navigator. */
  onOpen?: (route: SurvLink) => void;
}

export default function SurveillanceScreen({ header, onOpen }: Props) {
  useEffect(() => {
    surv.start();
    return () => surv.stop();
  }, []);
  useLinkedTab(TAB_IDS, surv.setTab);
  const {
    enabled,
    inert,
    hydrated,
    failed,
    pending,
    todayText,
    stateText,
    stateSafe,
    tab,
    dirty,
    saving,
  } = useSurv(
    useShallow(s => ({
      enabled: s.config.enabled,
      inert: isInert(s.config),
      hydrated: s.hydrated,
      failed: s.failed,
      pending: s.pending.enabled,
      todayText: s.todayText,
      stateText: s.stateText,
      stateSafe: s.stateSafe,
      tab: s.activeTab,
      dirty: s.dirty[s.activeTab],
      saving: s.saving,
    })),
  );
  const t = useWebTokens();
  const navigation = useNavigation();
  const open = (route: SurvLink) =>
    onOpen
      ? onOpen(route)
      : navigation.navigate(
          (route === 'events' ? 'recordings' : route) as never,
        );
  const compact = useCompact();

  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {header}
        <RecHero
          title={tr('surveillance.mode')}
          icon={ShieldIcon}
          stateLabel={tr('surveillance.status_label')}
          todayLabel={tr('surveillance.events_today')}
          stateColor={stateSafe ? t.tertiary : undefined}
          hero={{
            off: !enabled,
            badge: enabled
              ? { state: 'active', text: tr('surveillance.badge_on') }
              : { state: 'inactive', text: tr('surveillance.badge_off') },
            state: stateText,
          }}
          summary=""
          today={todayText}
          onToday={() => open('events')}
        >
          <SwitchRow
            dim={inert}
            last
            name={tr('surveillance.enable')}
            desc={tr('surveillance.enable_desc')}
            value={enabled}
            disabled={!hydrated || inert || pending}
            onChange={v => surv.toggleSurveillance(v)}
          />
        </RecHero>
        <PageTabs
          tabs={tabs()}
          active={tab}
          onChange={id => {
            saveTab('surveillance', id);
            surv.setTab(id);
          }}
          apply={{ enabled: dirty, saving, onPress: () => surv.apply() }}
        />
        <TabPane
          id={tab}
          style={{
            paddingHorizontal: sizes.pagePadH,
            paddingTop: compact ? 12 : 16,
            gap: compact ? 16 : 20,
          }}
        >
          {failed && <LoadFailed />}
          {tab === 'general' && <GeneralTab onOpen={open} />}
          {tab === 'detection' && <DetectionTab />}
          {tab === 'recording' && (
            <RecordingTab onStorage={() => open('storage')} />
          )}
          {tab === 'oem' && <DashcamTab onStorage={() => open('storage')} />}
        </TabPane>
      </ScrollView>
      <ConfirmHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
});
