// The controls the car's guide points at, by name. A control registers itself with useSpot.
import { useEffect, useRef } from 'react';
import type { View } from 'react-native';

type SpotRef = React.RefObject<View | null>;
const spots = new Set<{ name: string; ref: SpotRef }>();

/** The ref to put on the control (a plain View needs collapsable={false}); without a name it isn't one of the guide's. */
export function useSpot(name?: string): SpotRef {
  const ref = useRef<View>(null);
  useEffect(() => {
    if (!name) return;
    const spot = { name, ref };
    spots.add(spot);
    return () => {
      spots.delete(spot);
    };
  }, [name]);
  return ref;
}

/** Every view under the name: the same control can be on two pages, and hidden pages stay mounted. */
export function spotViews(name: string): View[] {
  return [...spots]
    .filter(s => s.name === name)
    .flatMap(s => s.ref.current ?? []);
}
