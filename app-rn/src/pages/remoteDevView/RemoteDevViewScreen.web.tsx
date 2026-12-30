// Browser: sees and uses OverDrive's own window in the car, below the cover shown while the car is off.
import { useWebLayout } from '@hooks/useWebLayout';
import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useOnFocus } from '@hooks/useOnFocus';
import ThemeButton from '@app/web/ThemeButton';
import TabbedPage from '@components/layout/TabbedPage';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import DevButton from './DevButton';
import {
  endSession,
  onTabShown,
  say,
  startSession,
  useDevView,
} from './devView';
import Viewer from './Viewer';

const START = {
  stopped: 'start_session',
  starting: 'starting',
  running: 'session_active',
};

function SessionStrip({ narrow }: { narrow: boolean }) {
  const t = usePageColors();
  const { phase, message } = useDevView(
    useShallow(s => ({ phase: s.phase, message: s.message })),
  );
  return (
    <View
      style={[
        styles.strip,
        narrow && styles.stacked,
        { backgroundColor: t.tile, borderColor: t.hairline },
      ]}
    >
      <View style={!narrow && styles.flex}>
        <Text style={[styles.name, { color: t.onSurface }]}>
          {say('live_session')}
        </Text>
        <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
          {say('live_session_hint')}
        </Text>
      </View>
      <DevButton
        large
        look="primary"
        full={narrow}
        label={say(START[phase])}
        onPress={startSession}
        disabled={phase !== 'stopped'}
      />
      <Text
        role="status"
        aria-live="polite"
        numberOfLines={1}
        style={[
          styles.message,
          { color: message?.error ? t.bad : t.onSurfaceVariant },
        ]}
      >
        {message?.text}
      </Text>
    </View>
  );
}

/** Pictures only while the tab is seen; leaving the page ends the session. */
function whileOpen() {
  const leave = () => {
    endSession(true);
  };
  document.addEventListener('visibilitychange', onTabShown);
  window.addEventListener('beforeunload', leave);
  return () => {
    document.removeEventListener('visibilitychange', onTabShown);
    window.removeEventListener('beforeunload', leave);
    leave();
  };
}

export default function RemoteDevViewScreen() {
  const t = usePageColors();
  const { width } = useWindowDimensions();
  useOnFocus(whileOpen);
  return (
    <TabbedPage>
      <View style={styles.page}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                {
                  color: t.onSurface,
                  fontSize: clamp(width * 0.03, 24, 34),
                },
              ]}
            >
              {say('page_title')}
            </Text>
            <Text style={[styles.subtitle, { color: t.onSurfaceVariant }]}>
              {say('subtitle')}
            </Text>
          </View>
          {useWebLayout() !== 'phone' && <ThemeButton />}
        </View>
        <SessionStrip narrow={width <= 620} />
        <Viewer />
      </View>
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1600, alignSelf: 'center', gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  title: { marginBottom: 4, fontWeight: '700' },
  subtitle: { fontSize: 16, lineHeight: 22.4 },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 10,
    minHeight: 76,
    padding: 14,
    paddingBottom: 30,
    borderWidth: 1,
    borderRadius: 14,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  flex: { flex: 1 },
  name: { fontSize: 14, lineHeight: 18.2, fontWeight: '700' },
  small: { marginTop: 2, fontSize: 12, lineHeight: 15.6 },
  message: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 9,
    minHeight: 16,
    fontSize: 12,
    lineHeight: 16,
  },
});
