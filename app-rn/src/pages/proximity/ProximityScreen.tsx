// Shared: Proximity: noticing approved phones and the key fob near the parked car, and what happens then.
import { usePagePad } from '@components/layout/layout';
import React, { useRef } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import ActivityCard from './ActivityCard';
import BleProbeCard from './BleProbeCard';
import BluetoothBadge from './BluetoothBadge';
import MasterCard from './MasterCard';
import LiveCards from './LiveCards';
import ModeRow from './ModeRow';
import OnePageProximity from './OnePageProximity';
import { ErrorBox } from './parts';
import {
  saveRules,
  setMaster,
  useProximity,
  useProximityLive,
  retryProximity,
} from './proximityStore';
import RulesCard from './RulesCard';
import { ChartCard, SignalSettings } from './SignalCards';
import Skeleton from '@components/feedback/Skeleton';

function ClassicProximity() {
  const padH = usePagePad();
  const t = usePageColors();
  const { page, error, advanced } = useProximity(
    useShallow(s => ({
      page: s.page,
      error: s.error,
      advanced: !!s.draft?.advanced,
    })),
  );
  const scroll = useRef<ScrollView>(null);
  /** Where the safe locations are: the page, the rules card, the section. */
  const at = useRef([0, 0, 0]);

  const toZones = (missing: 'zones' | void) => {
    if (!missing) return;
    const y = at.current.reduce((a, b) => a + b, 0);
    scroll.current?.scrollTo({ y: Math.max(0, y - 80) });
  };
  const body = () => {
    if (page === 'loading')
      return (
        <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
      );
    return (
      <>
        {!!error && <ErrorBox text={error} />}
        {page === 'error' ? (
          <View style={styles.retry}>
            <WButton
              secondary
              label={tr('common.retry')}
              onPress={retryProximity}
            />
          </View>
        ) : (
          <>
            <MasterCard onChange={async on => toZones(await setMaster(on))} />
            <ModeRow />
            <LiveCards />
            {advanced && (
              <>
                <ChartCard />
                <SignalSettings />
              </>
            )}
            <View onLayout={e => (at.current[1] = e.nativeEvent.layout.y)}>
              <RulesCard
                onSave={async () => toZones(await saveRules())}
                onZones={y => (at.current[2] = y)}
              />
            </View>
            {advanced && <BleProbeCard />}
            <ActivityCard />
          </>
        )}
      </>
    );
  };

  return (
    <ScrollView
      ref={scroll}
      style={styles.flex}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <View
        onLayout={e => (at.current[0] = e.nativeEvent.layout.y)}
        style={[styles.body, { paddingHorizontal: padH }]}
      >
        {Platform.OS !== 'web' && <BluetoothBadge />}
        {body()}
      </View>
    </ScrollView>
  );
}

export default function ProximityScreen() {
  useProximityLive();
  const onePage = useUiMode(s => s.newInterface);
  return onePage ? <OnePageProximity /> : <ClassicProximity />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { paddingTop: 16, gap: 16, maxWidth: 1440 },
  skeleton: { height: 320, borderRadius: 20, opacity: 0.6 },
  retry: { alignItems: 'flex-start' },
});
