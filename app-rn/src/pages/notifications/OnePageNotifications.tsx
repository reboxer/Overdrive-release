// Shared: Notifications in the new interface: whether alerts reach you, then the latest ones. What is sent where, the
// vehicle setup and the log's filters wait behind "Show advanced options".
import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import OnePage from '@components/layout/OnePage';
import { BigCard } from '@components/rows/BigRows';
import { useOnFocus } from '@hooks/useOnFocus';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { LogList, LogSelectionBar, LogTop } from './log/LogTab';
import { loadLog, plainLog, useNotifLog } from './log/notifLogStore';
import DevicesTab from './push/DevicesTab';
import PushTab from './push/PushTab';
import StatusBanner from './StatusBanner';
import TelegramRow from './simple/TelegramRow';
import TestRow from './simple/TestRow';
import TopCard from './simple/TopCard';
import TelegramTab from './TelegramTab';
import VehicleSetupTab from './VehicleSetupTab';

const BROWSER = Platform.OS === 'web';

function Recent({ onPage }: { onPage: () => void }) {
  const simple = useUiMode(isSimple);
  useOnFocus(() => void loadLog(), []);
  // Its filters and ticks can't be seen or undone in Simple.
  useEffect(() => {
    if (simple) plainLog();
  }, [simple]);
  return (
    <View style={styles.list}>
      {!simple && <LogTop />}
      <LogList onPage={onPage} />
    </View>
  );
}

const section = (id: string, body: React.ReactNode) => ({
  id,
  title: tr(`notif.tab_${id}`),
  body,
});

export default function OnePageNotifications() {
  const selecting = useNotifLog(s => s.selecting);
  return (
    <View style={styles.flex}>
      <OnePage
        top={
          <>
            <StatusBanner />
            <TopCard />
            <BigCard>
              <TelegramRow />
              <TestRow />
            </BigCard>
          </>
        }
        sections={[
          ...(BROWSER ? [section('push', <PushTab />)] : []),
          section('telegram', <TelegramTab />),
          ...(BROWSER ? [section('devices', <DevicesTab />)] : []),
          section('vehicle', <VehicleSetupTab />),
          {
            id: 'log',
            title: tr('notif.simple_recent'),
            always: true,
            body: toTop => <Recent onPage={toTop} />,
          },
        ]}
      />
      {selecting && (
        <View style={styles.selection}>
          <LogSelectionBar />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 10 },
  selection: { paddingHorizontal: 24, paddingVertical: 8 },
});
