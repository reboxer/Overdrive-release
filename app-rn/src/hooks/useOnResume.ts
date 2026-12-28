// Shared: runs once at the start and again each time the app comes back to the front.
import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

export function useOnResume(load: () => unknown) {
  const latest = useEffectEvent(load);
  useEffect(() => {
    latest();
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') latest();
    });
    return () => sub.remove();
  }, []);
}
