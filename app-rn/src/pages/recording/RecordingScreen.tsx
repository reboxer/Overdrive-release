// Shared: the Recording settings page (recording.html): status tile, Capture / Quality / Dashcam tabs
// with Apply in the tab bar. The car shows it in Settings → Recording and as the Recording page.
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { sizes } from '@theme/sizes';
import PageTabs from '@components/layout/PageTabs';
import { useCompact } from '@components/layout/layout';
import { CLIP_NAMES, CODEC_NAMES, TIER_NAMES } from '@features/dashcam/quality';
import CaptureTab from './CaptureTab';
import OemTab from './OemTab';
import QualityTab from './QualityTab';
import RecHero from '@features/dashcam/RecHero';
import { useShallow } from 'zustand/react/shallow';
import { recording } from './store/recording';
import { useRecording, type TabId } from './store/state';
import { MODE_NAMES } from './labelKeys';
import { saveTab, useLinkedTab } from '@hooks/savedTab';
import { tr } from '@i18n/useT';
import TabPane from '@components/layout/TabPane';

const tabs = (): { id: TabId; label: string }[] => [
  { id: 'capture', label: tr('recording.tab_capture') },
  { id: 'quality', label: tr('recording.tab_quality') },
  { id: 'oem', label: tr('recording.tab_oem') },
];

const TAB_IDS: TabId[] = ['capture', 'quality', 'oem'];

interface Props {
  header?: React.ReactNode;
  /** Opens another page (storage, recordings); defaults to the navigator. */
  onOpen?: (route: 'storage' | 'recordings') => void;
}

export default function RecordingScreen({ header, onOpen }: Props) {
  useEffect(() => {
    recording.start();
    return () => recording.stop();
  }, []);
  useLinkedTab(TAB_IDS, recording.setTab);
  const {
    saved: c,
    hero,
    todayText,
    tab,
    dirty,
    saving,
  } = useRecording(
    useShallow(s => ({
      saved: s.saved,
      hero: s.hero,
      todayText: s.todayText,
      tab: s.activeTab,
      dirty: s.dirty[s.activeTab],
      saving: s.saving,
    })),
  );
  const navigation = useNavigation();
  const open = (route: 'storage' | 'recordings') =>
    onOpen ? onOpen(route) : navigation.navigate(route as never);
  const compact = useCompact();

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
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      <RecHero
        hero={hero}
        summary={summary}
        today={todayText}
        onToday={() => open('recordings')}
      />
      <PageTabs
        tabs={tabs()}
        active={tab}
        onChange={id => {
          saveTab('recording', id);
          recording.setTab(id);
        }}
        apply={{
          enabled: dirty,
          saving,
          onPress: () => recording.apply(),
        }}
      />
      <TabPane
        id={tab}
        style={[
          styles.body,
          {
            paddingHorizontal: sizes.pagePadH,
            paddingTop: compact ? 12 : 16,
            gap: compact ? 16 : 20,
          },
        ]}
      >
        {tab === 'capture' && <CaptureTab onStorage={() => open('storage')} />}
        {tab === 'quality' && <QualityTab />}
        {tab === 'oem' && <OemTab onStorage={() => open('storage')} />}
      </TabPane>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  body: {},
});
