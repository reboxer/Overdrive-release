// Car: which rows the rail shows: the pins of Settings > Appearance, less what the new interface's simple menu
// leaves out (applyNavigationRailVisibility).
import { AppState } from 'react-native';
import { create } from 'zustand';
import { CAR_RAIL } from '@app/navigation/carRail';
import type { CarRailEntry } from '@app/navigation/types';
import { readAppearance } from '@platform/appearance';
import type { AppearanceState } from '@platform/appearanceTypes';

/** The pins' keys are the routes' names in snake case. */
const routeOf = (key: string) =>
  key.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

function hiddenRoutes({ newInterface, advanced, nav }: AppearanceState) {
  const simple = newInterface && !advanced;
  return nav
    .filter(p => !p.visible || (simple && p.advanced))
    .map(p => routeOf(p.key));
}

const useHidden = create(() => ({ routes: hiddenRoutes(readAppearance()) }));

/** After a change in Settings > Appearance. */
export const refreshRail = (app: AppearanceState) =>
  useHidden.setState({ routes: hiddenRoutes(app) });

/** A phone's browser can have changed it meanwhile. Returns how to stop. */
export function watchRail(): () => void {
  const sub = AppState.addEventListener('change', state => {
    if (state === 'active') refreshRail(readAppearance());
  });
  return () => sub.remove();
}

/** The current page's row always shows; a header only with a row under it. */
export function useRailRows(current: string): CarRailEntry[] {
  const hidden = useHidden(s => s.routes);
  const shown = CAR_RAIL.filter(
    e => 'section' in e || e.route === current || !hidden.includes(e.route),
  );
  return shown.filter(
    (e, i) => !('section' in e) || (shown[i + 1] && 'route' in shown[i + 1]),
  );
}
