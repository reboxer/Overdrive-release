// Shared: 0 to 1 and back, for an opacity or a slide.
import { useEffect, useState } from 'react';
import { Animated, Platform } from 'react-native';
import { ms } from '@components/motion/motion';

/** `start` 0 lets something that is there from the first draw fade in too. */
export function useFade(
  on: boolean,
  duration: number,
  start = on ? 1 : 0,
): Animated.Value {
  const [value] = useState(() => new Animated.Value(start));
  useEffect(() => {
    Animated.timing(value, {
      toValue: on ? 1 : 0,
      duration: ms(duration),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [on, duration, value]);
  return value;
}
