// Shared: the tab a page was left on, also after a restart (app-tabs.js). Only a tab that was pressed is kept, not one
// a link opened. `page` is the page's web name.
import { useCallback, useEffect, useState } from 'react';
import { useRoute } from '@react-navigation/native';
import { remember, remembered } from '@platform/storage';

const keyOf = (page: string) => `ot-active-tab-${page}.html`;

/** The first tab until one was pressed. */
export function savedTab<T extends string>(
  page: string,
  tabs: readonly T[],
): T {
  const saved = remembered(keyOf(page));
  return tabs.find(id => id === saved) ?? tabs[0];
}

export const saveTab = (page: string, id: string) => remember(keyOf(page), id);

/** Opens the tab a link or a search result names; the same link works again. */
export function useLinkedTab<T extends string>(
  tabs: readonly T[],
  open: (id: T) => void,
) {
  const link = useRoute().params as { tab?: string } | undefined;
  useEffect(() => {
    const id = tabs.find(x => x === link?.tab);
    if (id) open(id);
    // Only a new link opens a tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);
}

/** The open tab, how to open one, and how to open one that was pressed. */
export function useSavedTab<T extends string>(
  page: string,
  tabs: readonly T[],
) {
  const [tab, setTab] = useState<T>(() => savedTab(page, tabs));
  useLinkedTab(tabs, setTab);
  // Stable: the pages keep their header, tabs included, between draws.
  const pressTab = useCallback(
    (id: T) => {
      saveTab(page, id);
      setTab(id);
    },
    [page],
  );
  return [tab, setTab, pressTab] as const;
}
