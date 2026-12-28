// Shared: whether the page is the open one and the app is on screen.
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

const watch = (run: () => void) => {
  const sub = AppState.addEventListener('change', run);
  return () => sub.remove();
};
const onScreen = () => AppState.currentState !== 'background';

export function useInFront(): boolean {
  const focused = useIsFocused();
  return useSyncExternalStore(watch, onScreen, onScreen) && focused;
}
