// Shared: Notifications: the log, what Telegram and push deliver, and the vehicle setup alerts depend on.
import { usePagePad } from '@components/layout/layout';
import React, { useRef } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { useOnFocus } from '@hooks/useOnFocus';
import { sizes } from '@theme/sizes';
import PageTabs from '@components/layout/PageTabs';
import { usePageColors } from '@theme/colors';
import DevicesTab from './push/DevicesTab';
import { LogList, LogSelectionBar, LogTop } from './log/LogTab';
import { loadLog, useNotifLog } from './log/notifLogStore';
import { setBanner, useNotifPage } from './notifPage';
import PushTab from './push/PushTab';
import TelegramTab from './TelegramTab';
import { useSavedTab } from '@hooks/savedTab';
import VehicleSetupTab from './VehicleSetupTab';
import TabPane from '@components/layout/TabPane';

/** Push reaches phones and computers, not the car's own screen. */
const TABS =
  Platform.OS === 'web'
    ? (['log', 'push', 'telegram', 'devices', 'vehicle'] as const)
    : (['log', 'telegram', 'vehicle'] as const);
type TabId = 'log' | 'push' | 'telegram' | 'devices' | 'vehicle';

const TAB = {
  push: PushTab,
  telegram: TelegramTab,
  devices: DevicesTab,
  vehicle: VehicleSetupTab,
};

function StatusBanner() {
  const t = usePageColors();
  const banner = useNotifPage(s => s.banner);
  if (!banner) return null;
  const look = {
    ok: { backgroundColor: t.primarySoft, color: t.primary },
    warn: { backgroundColor: t.warningSoft, color: t.warning },
    error: { backgroundColor: t.badSoft, color: t.bad },
  }[banner.kind];
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        look,
        { fontSize: sizes.fs.label, lineHeight: sizes.fs.label * 1.5 },
      ]}
    >
      {banner.text}
    </Text>
  );
}

export default function NotificationsScreen() {
  const padH = usePagePad();
  const [tab, , pressTab] = useSavedTab<TabId>('notifications', TABS);
  const selecting = useNotifLog(s => s.selecting);
  const scroll = useRef<ScrollView>(null);

  useOnFocus(() => {
    if (tab === 'log') loadLog();
  }, [tab]);
  useOnFocus(() => () => setBanner(null));

  const log = tab === 'log';
  const pad = { paddingHorizontal: padH };
  const Tab = tab === 'log' ? null : TAB[tab];
  return (
    <View style={styles.flex}>
      <PageTabs<TabId>
        tabs={TABS.map(id => ({ id, label: tr(`notif.tab_${id}`) }))}
        active={tab}
        onChange={id => {
          pressTab(id);
          setBanner(null);
          scroll.current?.scrollTo({ y: 0, animated: false });
        }}
      />
      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={[1]}
      >
        <View>
          <View style={[styles.top, pad]}>
            <StatusBanner />
            {log && <LogTop />}
          </View>
        </View>
        <View style={pad}>
          {log && selecting && (
            <View style={styles.selection}>
              <LogSelectionBar />
            </View>
          )}
        </View>
        <TabPane id={tab} style={[log ? styles.list : styles.body, pad]}>
          {Tab ? (
            <Tab />
          ) : (
            <LogList onPage={() => scroll.current?.scrollTo({ y: 0 })} />
          )}
        </TabPane>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  top: { paddingTop: 16 },
  selection: { paddingTop: 8 },
  body: { gap: 16 },
  list: { gap: 10, paddingTop: 10 },
  banner: {
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    overflow: 'hidden',
  },
});
