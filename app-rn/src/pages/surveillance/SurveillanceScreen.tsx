// Shared: the Surveillance settings page (surveillance.html): status tile with the master switch,
// General / Detection / Recording / Dashcam tabs with Apply in the tab bar. The car shows it in
// Settings → Surveillance and as the Surveillance page.
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { ConfirmHost } from '@components/dialog/ConfirmDialog';
import LoadFailed from '@components/feedback/LoadFailed';
import { usePageColors } from '@theme/colors';
import RecHero from '@features/dashcam/RecHero';
import type { SurvLink } from './general/parts';
import DashcamTab from './DashcamTab';
import DetectionTab from './detection/DetectionTab';
import GeneralTab from './GeneralTab';
import OnePageSurveillance from './OnePageSurveillance';
import InfoNote from '@components/feedback/InfoNote';
import { useUiMode } from '@hooks/uiMode';
import RecordingTab from './RecordingTab';
import { tr } from '@i18n/useT';
import { saveTab, useLinkedTab } from '@hooks/savedTab';
import { isInert, surv, useSurv, type TabId } from './survStore';
import { ShieldIcon } from '@components/icons/lucide';
import TabbedPage from '@components/layout/TabbedPage';
import Toggle from '@components/forms/Toggle';
import { refreshSafe } from './survDetection';
import { useRead } from '@hooks/useRead';

const tabs = (): { id: TabId; label: string }[] => [
  { id: 'general', label: tr('surveillance.tab_general') },
  { id: 'detection', label: tr('surveillance.tab_detection') },
  { id: 'recording', label: tr('surveillance.tab_recording') },
  { id: 'oem', label: tr('surveillance.tab_oem') },
];

const TAB_IDS: TabId[] = ['general', 'detection', 'recording', 'oem'];

const NO_TABS: TabId[] = [];

interface Props {
  /** Opens another page; defaults to the navigator. */
  onOpen?: (route: SurvLink) => void;
}

export default function SurveillanceScreen({ onOpen }: Props) {
  useEffect(() => {
    surv.start();
    return () => surv.stop();
  }, []);
  const off = !useSurv(s => s.hydrated);
  useRead(['surveillance', 'page'], async () => surv.refresh(), {
    every: 10000,
    off,
  });
  useRead(['surveillance', 'status'], surv.pollStatus, { every: 3000, off });
  useRead(['surveillance', 'impact'], surv.refreshImpactStatus, {
    every: 5000,
    off,
  });
  useRead(['surveillance', 'safe'], refreshSafe, { every: 5000, off });
  const onePage = useUiMode(u => u.newInterface);
  // The one page scrolls to a linked tab itself.
  useLinkedTab(onePage ? NO_TABS : TAB_IDS, surv.setTab);
  const {
    enabled,
    inert,
    hydrated,
    failed,
    pending,
    today,
    camerasOff,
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
      today: s.today,
      camerasOff:
        s.config.byd100fParkedSentrySupported === true &&
        s.config.byd100fParkedSentry !== true,
      stateText: s.stateText,
      stateSafe: s.stateSafe,
      tab: s.activeTab,
      dirty: s.dirty[s.activeTab],
      saving: s.saving,
    })),
  );
  const t = usePageColors();
  const navigation = useNavigation();
  const open = (route: SurvLink) =>
    onOpen
      ? onOpen(route)
      : navigation.navigate(
          (route === 'events' ? 'recordings' : route) as never,
        );

  if (onePage)
    return (
      <View style={styles.flex}>
        <OnePageSurveillance onOpen={open} />
        <ConfirmHost />
      </View>
    );

  return (
    <View style={styles.flex}>
      <TabbedPage
        hero={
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
            notice={
              camerasOff && (
                <InfoNote
                  text={tr('surveillance.byd100f_parked_sentry_off_note')}
                />
              )
            }
            today={today === null ? '--' : `${today} →`}
            onToday={() => open('events')}
            control={
              <Toggle
                label={tr('surveillance.enable')}
                value={enabled}
                disabled={!hydrated || inert || pending}
                onChange={v => surv.toggleSurveillance(v)}
              />
            }
          />
        }
        tabs={tabs()}
        active={tab}
        onChange={id => {
          saveTab('surveillance', id);
          surv.setTab(id);
        }}
        apply={{ enabled: dirty, saving, onPress: () => surv.apply() }}
      >
        {failed && <LoadFailed />}
        {tab === 'general' && <GeneralTab onOpen={open} />}
        {tab === 'detection' && <DetectionTab />}
        {tab === 'recording' && (
          <RecordingTab onStorage={() => open('storage')} />
        )}
        {tab === 'oem' && <DashcamTab onStorage={() => open('storage')} />}
      </TabbedPage>
      <ConfirmHost />
    </View>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
