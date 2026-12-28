// Car: Back's order, as in the classic app (navigateToRailDestination): opening a page that is already in it goes back
// to that place, so from the Dashboard, always the first, Back leaves the app.
import type {
  NavigationAction,
  ParamListBase,
  Router,
  TabNavigationState,
} from '@react-navigation/native';

type State = TabNavigationState<ParamListBase>;

export const classicBack = <A extends NavigationAction>(
  original: Router<State, A>,
): Partial<Router<State, A>> => ({
  getStateForAction(state, action, options) {
    const next = original.getStateForAction(state, action, options);
    if (!next?.history || next.index === undefined) return next;
    const { key } = next.routes[next.index];
    const at = state.history.findIndex(
      h => h.type === 'route' && h.key === key,
    );
    return at < 0
      ? next
      : ({ ...next, history: state.history.slice(0, at + 1) } as State);
  },
});
