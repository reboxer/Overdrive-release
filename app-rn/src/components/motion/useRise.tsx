// Shared: a long list's rows rise with its tab, as TabPane's cards do. Rows that come later, by scrolling, don't.
import React, { useMemo, useRef, useState } from 'react';
import type { ListRenderItem } from '@shopify/flash-list';
import Animated from 'react-native-reanimated';
import { TAB_IN } from './motion';

function Rise({
  opening,
  children,
}: {
  opening: boolean;
  children: React.ReactNode;
}) {
  // Decided once: drawing the row again must not cut it short.
  const [style] = useState(opening ? TAB_IN : undefined);
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** For the FlashList: how it draws its rows, and what tells it has drawn the first ones. */
export function useRise<T extends { kind: string }>(
  render: ListRenderItem<T>,
): { renderItem: ListRenderItem<T>; onLoad: () => void } {
  const drawn = useRef(false);
  return useMemo(
    () => ({
      renderItem: info => {
        const row = render(info);
        // The page's own top stays; the filters stick there.
        if (['header', 'filters'].includes(info.item.kind)) return row;
        return <Rise opening={!drawn.current}>{row}</Rise>;
      },
      onLoad: () => {
        drawn.current = true;
      },
    }),
    [render],
  );
}
