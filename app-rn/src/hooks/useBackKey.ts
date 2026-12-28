// Shared: the car's Back key closes what is open over a page. The browser has no Back key of its own.
import { useEffect, useEffectEvent } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';

export function useBackKey(open: boolean, close: () => void) {
  const navigation = useNavigation();
  const pressed = useEffectEvent(() => {
    if (!navigation.isFocused()) return false;
    close();
    return true;
  });
  useEffect(() => {
    if (!open || Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () =>
      pressed(),
    );
    return () => sub.remove();
  }, [open]);
}
