// Car: the page the app was left on. A normal start opens the Dashboard, as in the classic app; this is for a new
// language, which redraws everything, and for Android restoring an app it had closed.
import type { NavigationState } from '@react-navigation/native';
import { isRemote } from '@platform/interfaceMode';
import { remember, remembered } from '@platform/storage';

const KEY = 'nav.lastPage';
const SECTION = 'nav.settingsSection';
let last: NavigationState | undefined;

export function keepPage(state: NavigationState | undefined) {
  if (!state) return;
  last = state;
  // The page to come back to is the one on the car's own screen.
  if (!isRemote) remember(KEY, state.routes[state.index].name);
}

export function keepSection(section: string) {
  if (!isRemote) remember(SECTION, section);
}

/** Where to go back to: the page and, in Settings, its section. */
export function lastPage(): [string, object?] | null {
  const page = remembered(KEY);
  if (page !== 'settings') return page ? [page] : null;
  return [page, { section: remembered(SECTION) ?? undefined }];
}

/** Where the app was before it was redrawn. Without the pages' links: those were opened already. */
export const stateBefore = () =>
  last && {
    ...last,
    routes: last.routes.map(({ key, name }) => ({ key, name })),
  };
