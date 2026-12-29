// Shared: a settings page with tabs: its header, the tabs, then the open tab's cards (or the sign-in card).
import React, { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { sizes } from '@theme/sizes';
import type { FlashListRef } from '@shopify/flash-list';
import LongPage, { type LongList, type LongRow } from './LongPage';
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
  long,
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
  /** For a page where a tab has a long list: the open tab's, the children go below it. */
  long?: LongList;
  children: React.ReactNode;
}) {
  const t = useWebTokens();
  const scroll = useRef<ScrollView>(null);
  const list = useRef<FlashListRef<LongRow>>(null);
  const pad = { paddingHorizontal: sizes.pagePadH };
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    list.current?.scrollToOffset({ offset: 0, animated: false });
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
  const top = (
    <>
      {header}
      {tabs && active !== undefined && onChange && (
        <PageTabs<T> tabs={tabs} active={active} onChange={onChange} />
      )}
    </>
  );
  const shownBadge = Platform.OS !== 'web' && badge;
  if (long)
    return (
      <LongPage
        ref={list}
        header={top}
        {...long}
        before={
          (shownBadge || long.before) && (
            <>
              {shownBadge}
              {long.before && (
                <TabPane id={active} style={styles.cards}>
                  {long.before}
                </TabPane>
              )}
            </>
          )
        }
      >
        <TabPane id={active} style={styles.cards}>
          {children}
        </TabPane>
      </LongPage>
    );
  return (
    <ScrollView
      ref={scroll}
      style={[styles.flex, { backgroundColor: t.body }]}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {top}
      <View
        onLayout={e => (bodyAt.current = e.nativeEvent.layout.y)}
        style={[styles.body, pad]}
      >
        {shownBadge}
        <TabPane id={active} style={styles.cards}>
          {children}
        </TabPane>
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
