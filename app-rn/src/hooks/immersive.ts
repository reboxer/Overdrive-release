// Shared: a page that fills the window (a full screen player) hides the navigation around it.
import { useEffect, useSyncExternalStore } from 'react';

let on = false;
const listeners = new Set<() => void>();

export function setImmersive(next: boolean): void {
  if (next === on) return;
  on = next;
  listeners.forEach(l => l());
}

export const useImmersive = () =>
  useSyncExternalStore(
    l => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => on,
    () => on,
  );

/** Hides it while `full`, and never after the page is gone. */
export function useImmersiveWhile(full: boolean) {
  useEffect(() => {
    setImmersive(full);
    return () => setImmersive(false);
  }, [full]);
}
