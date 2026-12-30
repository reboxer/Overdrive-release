// Browser: the pages the menu and the search leave out without "Show advanced options".
import { routeForHref } from '@app/navigation/routes';
import type { WebNavEntry } from '@app/navigation/types';

/** The page that is open stays listed. */
export const hiddenIn =
  (simple: boolean, current?: string) => (e: WebNavEntry) =>
    simple &&
    !!e.advanced &&
    (!current || !e.href || routeForHref(e.href)?.id !== current);
