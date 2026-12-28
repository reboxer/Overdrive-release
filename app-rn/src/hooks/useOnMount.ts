// Shared: runs once, when its component appears; what it returns runs when it goes.
import { useEffect, useEffectEvent } from 'react';

export function useOnMount(run: () => void | (() => void)) {
  const first = useEffectEvent(run);
  useEffect(() => first(), []);
}
