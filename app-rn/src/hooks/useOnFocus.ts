// Shared: runs when the page is opened or shown again; what it returns runs when the page is left.
import { useCallback, useEffectEvent, type DependencyList } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/** It also runs again when something in `again` changes. Always the function of the last draw: no useCallback needed. */
export function useOnFocus(
  open: () => void | (() => void),
  again: DependencyList = [],
) {
  const latest = useEffectEvent(open);
  // A focus effect is an effect too, which the lint doesn't know.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/rules-of-hooks
  useFocusEffect(useCallback(() => latest(), again));
}
