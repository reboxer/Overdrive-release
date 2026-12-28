// Shared: Live: the cameras, and where the car is (live-view.html).
import React, { useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useBackKey } from '@hooks/useBackKey';
import { useOnFocus } from '@hooks/useOnFocus';
import { useRead } from '@hooks/useRead';
import { getDvr, type Combined } from '@api/endpoints/streaming';
import { useImmersive } from '@hooks/immersive';
import SignInCard from '@auth/SignInCard';
import { signedIn, useSignInGate } from '@auth/signInGate';
import { clamp } from '@lib/values';
import CameraSelector from './CameraSelector';
import {
  closeLive,
  openLive,
  pauseLive,
  resumeLive,
  useLiveSession,
} from './liveSession';
import { LocationCard, MapPage } from '@features/carMap/LocationCard';
import Stage from './Stage';
import { useCarMap } from '@features/carMap/useCarMap';
import { usePageSize } from '@components/layout/pageSize';

const car = Platform.OS !== 'web';
/** The car's side column: narrower, its headings and labels no longer fit; lower than both cards, it scrolls. */
const CARDS_WIDTH = 290;
const CARDS_MIN = 456;

const NO_DVR = { dvr: false, combined: 'hidden' as Combined };

export default function LiveScreen({ header }: { header?: React.ReactNode }) {
  const { width, height } = usePageSize();
  const focused = useIsFocused();
  const signIn = useSignInGate(s => s.needed);
  const full = useImmersive();
  const aspect = useLiveSession(s => s.aspect);
  const { data: dvr } = useRead(['dvr'], getDvr, { off: signIn });
  const [expanded, setExpanded] = useState(false);
  const map = useCarMap(focused && !signIn);

  useOnFocus(() => {
    if (signIn) return;
    openLive();
    const watch = AppState.addEventListener('change', state => {
      if (state === 'active') resumeLive();
      else if (state === 'background') pauseLive();
    });
    return () => {
      watch.remove();
      closeLive();
    };
  }, [signIn]);
  useBackKey(expanded, () => setExpanded(false));

  if (signIn)
    return (
      <ScrollView>
        {header}
        <SignInCard onSignedIn={signedIn} />
      </ScrollView>
    );

  const wide = width > height;
  const phone = width <= 768;
  const tight = phone && !wide;
  // Too low for both cards: the column scrolls.
  const scrolls = wide && (car ? height < CARDS_MIN : phone || height <= 500);
  const card = scrolls ? styles.low : styles.share;
  const cards = (
    <>
      <CameraSelector
        {...(dvr ?? NO_DVR)}
        tight={tight}
        style={tight ? styles.cameras : [card, !scrolls && styles.more]}
      />
      <LocationCard
        map={map}
        tight={tight}
        style={tight ? styles.place : card}
        onExpand={() => setExpanded(true)}
      />
    </>
  );
  const rail = wide
    ? {
        width: car
          ? Math.min(380, Math.max(CARDS_WIDTH, width * 0.28))
          : phone
          ? clamp(width * 0.28, 220, 300)
          : clamp(width * 0.28, 270, 380),
      }
    : null;
  return (
    <View style={styles.page}>
      {!full && header}
      <View style={[styles.main, wide && styles.row]}>
        <View
          style={
            tight && !full
              ? { height: width / aspect, flexShrink: 1 }
              : styles.stage
          }
        >
          <Stage small={phone} />
        </View>
        {scrolls ? (
          <ScrollView
            style={[styles.scroll, rail]}
            contentContainerStyle={styles.rail}
          >
            {cards}
          </ScrollView>
        ) : (
          <View
            style={
              tight
                ? [
                    styles.under,
                    { minHeight: height <= 650 ? 200 : 220 },
                    !full && styles.stage,
                  ]
                : [styles.rail, rail, !wide && styles.below]
            }
          >
            {cards}
          </View>
        )}
        {expanded && <MapPage map={map} onClose={() => setExpanded(false)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  main: { flex: 1 },
  row: { flexDirection: 'row' },
  stage: { flex: 1 },
  scroll: { flexGrow: 0 },
  rail: { padding: 12, gap: 12 },
  below: { height: 640 },
  under: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 4,
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  cameras: { width: '58%' },
  place: { flex: 1 },
  share: { flexGrow: 46, flexShrink: 1, flexBasis: 0, minHeight: 210 },
  more: { flexGrow: 54 },
  low: { minHeight: 240 },
});
