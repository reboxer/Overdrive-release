// Shared: a page of cards, with its tabs pinned above them. A status card goes first and scrolls away; the tabs under
// it stay.
import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { FlashListRef } from '@shopify/flash-list';
import { useCompact, usePagePad } from './layout';
import LongPage, { type LongList, type LongRow } from './LongPage';
import PageTabs, { type PageTabsProps } from './PageTabs';
import TabPane from './TabPane';

export default function TabbedPage<T extends string>({
  hero,
  tabs,
  active,
  onChange,
  apply,
  scrollTo,
  long,
  children,
}: Partial<PageTabsProps<T>> & {
  hero?: React.ReactNode;
  /** Scrolls there, measured from the first card, each time `key` changes. */
  scrollTo?: { y: number; key: number };
  /** For a page where a tab has a long list: the open tab's, the children go below it. */
  long?: LongList;
  children: React.ReactNode;
}) {
  const scroll = useRef<ScrollView>(null);
  const list = useRef<FlashListRef<LongRow>>(null);
  const compact = useCompact();
  const pad = { paddingHorizontal: usePagePad() };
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
  const bar = tabs && active !== undefined && onChange && (
    <PageTabs<T>
      tabs={tabs}
      active={active}
      onChange={onChange}
      apply={apply}
    />
  );
  if (long)
    return (
      <View style={styles.flex}>
        {bar}
        <LongPage
          ref={list}
          {...long}
          before={
            long.before && (
              <TabPane id={active} style={styles.cards}>
                {long.before}
              </TabPane>
            )
          }
        >
          <TabPane id={active} style={styles.cards}>
            {children}
          </TabPane>
        </LongPage>
      </View>
    );
  return (
    <View style={styles.flex}>
      {!hero && bar}
      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        stickyHeaderIndices={hero && bar ? [1] : undefined}
      >
        {hero}
        {hero && bar ? <View style={styles.pinned}>{bar}</View> : null}
        <View
          onLayout={e => (bodyAt.current = e.nativeEvent.layout.y)}
          style={[{ paddingTop: compact ? 12 : 16 }, pad]}
        >
          <TabPane id={active} style={styles.cards}>
            {children}
          </TabPane>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  pinned: { zIndex: 1 },
  cards: { gap: 16 },
});
