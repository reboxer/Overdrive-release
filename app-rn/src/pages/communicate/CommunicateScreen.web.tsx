// Browser: talk to people in the car, listen to them, or put a message on its screen.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useOnFocus } from '@hooks/useOnFocus';
import { useCompact } from '@components/layout/layout';
import TabbedPage from '@components/layout/TabbedPage';
import { useRead } from '@hooks/useRead';
import { stopListening } from '@features/cabinAudio/cabinAudio';
import {
  loadVoice,
  pollDelay,
  refreshCar,
  releaseTalk,
  say,
  useCommunicate,
} from './communicateStore';
import MessageCard from './MessageCard';
import TalkCard from './TalkCard';

type Panel = 'talk' | 'message';

export default function CommunicateScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const compact = useCompact();
  const [panel, setPanel] = useState<Panel>('talk');
  const everyMs = useCommunicate(s => pollDelay(s.status));
  useRead(['communicate'], refreshCar, { every: everyMs });
  useOnFocus(() => {
    loadVoice();
    // Nothing may keep a microphone or the cabin open once this page is out of sight.
    return () => {
      releaseTalk('left');
      stopListening();
    };
  });
  useEffect(() => {
    const hide = () => {
      if (!document.hidden) return loadVoice();
      releaseTalk('hidden');
      stopListening();
    };
    const leave = () => {
      releaseTalk('left');
      stopListening();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
    };
  }, []);
  if (!compact)
    return (
      <TabbedPage header={header}>
        <View style={styles.row}>
          <TalkCard />
          <MessageCard />
        </View>
      </TabbedPage>
    );
  return (
    <TabbedPage<Panel>
      header={header}
      tabs={(['talk', 'message'] as const).map(id => ({ id, label: say(id) }))}
      active={panel}
      onChange={id => {
        if (id !== 'talk') releaseTalk('tab');
        setPanel(id);
      }}
    >
      {panel === 'talk' ? <TalkCard /> : <MessageCard />}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
});
