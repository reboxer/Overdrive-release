// Shared: a state that starts over when what it belongs to changes (a draft of a saved value).
import { useState } from 'react';

export function useStateFor<T>(owner: unknown, start: () => T) {
  const [held, setHeld] = useState(() => ({ owner, value: start() }));
  let now = held;
  if (!Object.is(held.owner, owner)) {
    now = { owner, value: start() };
    // While drawing: an effect would show the old value for a moment.
    setHeld(now);
  }
  const set = (next: T | ((value: T) => T)) =>
    setHeld(h => ({
      ...h,
      value: next instanceof Function ? next(h.value) : next,
    }));
  return [now.value, set] as const;
}
