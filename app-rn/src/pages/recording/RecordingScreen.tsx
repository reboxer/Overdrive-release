// Shared: the Recording settings page (recording.html): status tile, Capture / Quality / Dashcam tabs
// with Apply in the tab bar. The car shows it in Settings → Recording and as the Recording page.
import React, { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { CLIP_NAMES, CODEC_NAMES, TIER_NAMES } from '@features/dashcam/quality';
import CaptureTab from './CaptureTab';
import OnePageRecording from './OnePageRecording';
import { useUiMode } from '@hooks/uiMode';
import OemTab from './OemTab';
import QualityTab from './QualityTab';
import { usePageColors } from '@theme/colors';
import RecHero from '@features/dashcam/RecHero';
import { useShallow } from 'zustand/react/shallow';
import { recording } from './store/recording';
import { useRecording, type TabId } from './store/state';
import { MODE_NAMES } from './labelKeys';
import { saveTab, useLinkedTab } from '@hooks/savedTab';
import { tr } from '@i18n/useT';
import TabbedPage from '@components/layout/TabbedPage';
import { useRead } from '@hooks/useRead';

const tabs = (): { id: TabId; label: string }[] => [
  { id: 'capture', label: tr('recording.tab_capture') },
  { id: 'quality', label: tr('recording.tab_quality') },
  { id: 'oem', label: tr('recording.tab_oem') },
];

const TAB_IDS: TabId[] = ['capture', 'quality', 'oem'];
const NO_TABS: TabId[] = [];

interface Props {
  /** Opens another page (storage, recordings); defaults to the navigator. */
  onOpen?: (route: 'storage' | 'recordings') => void;
}

export default function RecordingScreen({ onOpen }: Props) {
  useEffect(() => {
    recording.start();
    return () => recording.stop();
  }, []);
  const { primary } = usePageColors();
  const off = !useRecording(s => s.hydrated);
  useRead(['recording', 'page'], async () => recording.refresh(), {
    every: 10000,
    off,
  });
  useRead(['recording', 'status'], recording.pollStatus, { every: 3000, off });
  // The one page scrolls to a linked tab itself.
  useLinkedTab(
    useUiMode(u => u.newInterface) ? NO_TABS : TAB_IDS,
    recording.setTab,
  );
  const {
    saved: c,
    hero,
    today,
    tab,
    dirty,
    saving,
  } = useRecording(
    useShallow(s => ({
      saved: s.saved,
      hero: s.hero,
      today: s.today,
      tab: s.activeTab,
      dirty: s.dirty[s.activeTab],
      saving: s.saving,
    })),
  );
  const navigation = useNavigation();
  const open = (route: 'storage' | 'recordings') =>
    onOpen ? onOpen(route) : navigation.navigate(route as never);

  const onePage = useUiMode(u => u.newInterface);
  if (onePage) return <OnePageRecording onOpen={open} />;

  const summary = !c
    ? ''
    : c.recordingMode === 'NONE'
    ? tr('recording.select_mode_desc')
    : [
        tr(MODE_NAMES[c.recordingMode]),
        tr(TIER_NAMES[c.recordingQuality]),
        CODEC_NAMES[c.recordingCodec],
        tr(CLIP_NAMES[c.segmentDurationMinutes]),
      ]
        .filter(Boolean)
        .join(' · ');

  return (
    <TabbedPage
      hero={
        <RecHero
          hero={hero}
          summary={summary}
          today={today === null ? '--' : `${today} →`}
          onToday={() => open('recordings')}
          todayColor={primary}
        />
      }
      tabs={tabs()}
      active={tab}
      onChange={id => {
        saveTab('recording', id);
        recording.setTab(id);
      }}
      apply={{ enabled: dirty, saving, onPress: () => recording.apply() }}
    >
      {tab === 'capture' && <CaptureTab onStorage={() => open('storage')} />}
      {tab === 'quality' && <QualityTab />}
      {tab === 'oem' && <OemTab onStorage={() => open('storage')} />}
    </TabbedPage>
  );
}
