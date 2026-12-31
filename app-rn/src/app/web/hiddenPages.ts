// Browser: the pages the menu and the search leave out without "Show advanced options".
import type { MenuLink } from './menu';

/** The page that is open stays listed. */
export const hiddenIn =
  (simple: boolean, current?: string) =>
  ({ advanced, route }: MenuLink) =>
    simple && !!advanced && route !== current;
