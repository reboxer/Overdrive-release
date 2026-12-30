// Shared: a page with one long list among its cards. Only the list's rows in view are drawn; the cards above and below
// stay, so nothing typed into them is lost by scrolling.
import { usePagePad } from './layout';
import React from 'react';
import { View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import WCard from '@components/cards/WCard';

export interface LongRow {
  key: string;
  draw: () => React.ReactNode;
}

export interface LongList {
  /** The cards above the rows. */
  before?: React.ReactNode;
  rows: LongRow[];
  /** The rows go on inside the card above (part="top"); the card below ends it (part="bottom"). */
  inCard?: boolean;
}

// It must not hold on to a row when a card above it changes its height.
const STAY = { disabled: true };

export default function LongPage({
  ref,
  header,
  before,
  rows,
  inCard = false,
  gap = 16,
  paddingTop = gap,
  paddingBottom = 32,
  children,
}: LongList & {
  ref?: React.Ref<FlashListRef<LongRow>>;
  /** As wide as the page. */
  header?: React.ReactNode;
  gap?: number;
  paddingTop?: number;
  paddingBottom?: number;
  /** The cards below the rows. */
  children?: React.ReactNode;
}) {
  const pad = { paddingHorizontal: usePagePad() };
  return (
    <FlashList
      ref={ref}
      data={rows}
      keyExtractor={row => row.key}
      renderItem={({ item }) => (
        <View style={[pad, !inCard && { paddingTop: gap }]}>
          {inCard ? <WCard part="middle">{item.draw()}</WCard> : item.draw()}
        </View>
      )}
      ListHeaderComponent={
        <>
          {header}
          {!!before && <View style={[pad, { gap, paddingTop }]}>{before}</View>}
        </>
      }
      ListFooterComponent={
        <View style={[pad, { gap, paddingTop: inCard ? 0 : gap }]}>
          {children}
        </View>
      }
      maintainVisibleContentPosition={STAY}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom }}
    />
  );
}
