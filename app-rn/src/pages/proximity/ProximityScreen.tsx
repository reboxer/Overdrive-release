// Shared: Proximity: noticing approved phones and the key fob near the parked car, and what happens then.
import React, { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useInFront } from '@hooks/useInFront';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import SignInCard from '@auth/SignInCard';
import ActivityCard from './ActivityCard';
import BleProbeCard from './BleProbeCard';
import BluetoothBadge from './BluetoothBadge';
import LiveCard from './LiveCard';
import MasterCard from './MasterCard';
import { ErrorBox, useWidth } from './parts';
import PhoneCard from './PhoneCard';
import { say } from './proximityDraft';
import {
  saveRules,
  setAdvanced,
  setMaster,
  useProximity,
  visitProximity,
} from './proximityStore';
import RulesCard from './RulesCard';
import { ChartCard, SignalSettings } from './SignalCards';
import Skeleton from '@components/feedback/Skeleton';
import Toggle from '@components/forms/Toggle';

export default function ProximityScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const { stacked, phone } = useWidth();
  const { page, error, saving, advanced } = useProximity(
    useShallow(s => ({
      page: s.page,
      error: s.error,
      saving: s.saving,
      advanced: !!s.draft?.advanced,
    })),
  );
  const scroll = useRef<ScrollView>(null);
  /** Where the safe locations are: the page, the rules card, the section. */
  const at = useRef([0, 0, 0]);

  // Live only while the page is on screen.
  const front = useInFront();
  useEffect(() => (front ? visitProximity() : undefined), [front]);

  const toZones = (missing: 'zones' | void) => {
    if (!missing) return;
    const y = at.current.reduce((a, b) => a + b, 0);
    scroll.current?.scrollTo({ y: Math.max(0, y - 80) });
  };
  const retry = () => {
    useProximity.setState({ page: 'loading', error: '' });
    visitProximity();
  };

  const body = () => {
    if (page === 'signin') return <SignInCard onSignedIn={retry} />;
    if (page === 'loading')
      return (
        <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
      );
    return (
      <>
        {!!error && <ErrorBox text={error} />}
        {page === 'error' ? (
          <View style={styles.retry}>
            <WButton secondary label={tr('common.retry')} onPress={retry} />
          </View>
        ) : (
          <>
            <MasterCard onChange={async on => toZones(await setMaster(on))} />
            <View style={styles.mode}>
              <View style={[styles.modeText, phone && styles.modePhone]}>
                <Text style={[styles.modeTitle, { color: t.onSurfaceVariant }]}>
                  {say('advanced_mode')}
                </Text>
                <Text style={[styles.modeDesc, { color: t.outline }]}>
                  {say('advanced_mode_desc')}
                </Text>
              </View>
              <Toggle
                size="normal"
                label={say('advanced_mode_aria')}
                value={advanced}
                disabled={saving}
                onChange={setAdvanced}
              />
            </View>
            <View style={[styles.cards, !stacked && styles.side]}>
              <View style={!stacked && styles.wide}>
                <LiveCard />
              </View>
              <View style={!stacked && styles.narrow}>
                <PhoneCard />
              </View>
            </View>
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
      style={[styles.flex, { backgroundColor: t.body }]}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      <View
        onLayout={e => (at.current[0] = e.nativeEvent.layout.y)}
        style={[styles.body, { paddingHorizontal: sizes.pagePadH }]}
      >
        {Platform.OS !== 'web' && <BluetoothBadge />}
        {body()}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { paddingTop: 16, gap: 16, maxWidth: 1440 },
  skeleton: { height: 320, borderRadius: 20, opacity: 0.6 },
  retry: { alignItems: 'flex-start' },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 5,
    paddingHorizontal: 2,
  },
  modeText: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modePhone: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  modeTitle: { fontSize: 11, fontWeight: '500' },
  modeDesc: { flexShrink: 1, fontSize: 10 },
  cards: { gap: 16 },
  side: { flexDirection: 'row' },
  wide: { flex: 1.6, flexBasis: 0, minWidth: 0 },
  narrow: { flex: 1, flexBasis: 0, minWidth: 0 },
});
