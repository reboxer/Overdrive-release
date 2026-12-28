// Shared: a settings page with tabs: its header, the tabs, then the open tab's cards (or the sign-in card).
import React, { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import SignInCard from '@auth/SignInCard';
import { signedIn, useSignInGate } from '@auth/signInGate';
import { sizes } from '@theme/sizes';
import PageTabs from './PageTabs';
import { useWebTokens } from '@theme/webTokens';
import TabPane from './TabPane';

export default function TabbedPage<T extends string>({
  header,
  badge,
  tabs,
  active,
  onChange,
  scrollTo,
  children,
}: {
  header: React.ReactNode;
  /** The page's status. The browser has it in the page header (the route's webBadges). */
  badge?: React.ReactNode;
  tabs?: { id: T; label: string }[];
  active?: T;
  onChange?: (id: T) => void;
  /** Scrolls there, measured from the first card, each time `key` changes. */
  scrollTo?: { y: number; key: number };
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  const signIn = useSignInGate(s => s.needed);
  const scroll = useRef<ScrollView>(null);
  const pad = { paddingHorizontal: sizes.pagePadH };
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [active]);
  const bodyAt = useRef(0);
  const { key: scrollKey, y: scrollY = 0 } = scrollTo ?? {};
  const scrolled = useRef<number>(undefined);
  useEffect(() => {
    if (scrollKey === undefined || scrolled.current === scrollKey) return;
    scrolled.current = scrollKey;
    scroll.current?.scrollTo({
      y: scrollY && bodyAt.current + scrollY - 16,
      animated: false,
    });
  }, [scrollKey, scrollY]);
  return (
    <ScrollView
      ref={scroll}
      style={[styles.flex, { backgroundColor: t.body }]}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      {tabs && active !== undefined && onChange && (
        <PageTabs<T> tabs={tabs} active={active} onChange={onChange} />
      )}
      <View
        onLayout={e => (bodyAt.current = e.nativeEvent.layout.y)}
        style={[styles.body, pad]}
      >
        {signIn ? (
          <SignInCard onSignedIn={signedIn} />
        ) : (
          <>
            {Platform.OS !== 'web' && badge}
            <TabPane id={active} style={styles.cards}>
              {children}
            </TabPane>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { gap: 16, paddingTop: 16 },
  cards: { gap: 16 },
});
