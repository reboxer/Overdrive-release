// Car: which rows the rail shows: the pins of Settings > Appearance, less what the new interface's simple menu
// leaves out (applyNavigationRailVisibility).
import { AppState } from 'react-native';
import { CAR_RAIL, RAIL_OWNER } from '@app/navigation/carRail';
import type { CarRailEntry } from '@app/navigation/types';
import { isSimpleLook, useAppearance } from '@hooks/appearance';
import { readAppearance } from '@platform/appearance';

/** The pins' keys are the routes' names in snake case. */
const routeOf = (key: string) =>
  key.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

/** A phone's browser can have changed it meanwhile. Returns how to stop. */
export function watchRail(): () => void {
  const sub = AppState.addEventListener('change', state => {
    if (state === 'active') useAppearance.setState(readAppearance());
  });
  return () => sub.remove();
}

/** The row a page lights up. */
export const useRailRow = (page: string) =>
  useAppearance(s =>
    isSimpleLook(s) &&
    CAR_RAIL.some(e => 'route' in e && e.simpleOnly && e.route === page)
      ? page
      : RAIL_OWNER[page] ?? page,
  );

/** The current page's row always shows; a header only with a row under it. */
export function useRailRows(current: string): CarRailEntry[] {
  const simple = useAppearance(isSimpleLook);
  const nav = useAppearance(s => s.nav);
  const hidden = nav
    .filter(p => !p.visible || (simple && p.advanced))
    .map(p => routeOf(p.key));
  const shown = CAR_RAIL.filter(
    e =>
      'section' in e ||
      (e.simpleOnly
        ? simple
        : e.route === current || !hidden.includes(e.route)),
  );
  return shown.filter(
    (e, i) => !('section' in e) || (shown[i + 1] && 'route' in shown[i + 1]),
  );
}
