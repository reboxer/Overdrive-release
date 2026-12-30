// Shared: a dialog grows in from the middle, a sheet slides in from its edge; both go back the same way, fading
// with their scrim. Paper's own fade starts before the dialog is drawn, so a slow one would just pop in.
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { ms } from '@components/motion/motion';
import { isRtl } from '@theme/sides';

/** Paper's Modal goes in this time. */
export const LEAVE = 220;

export function useDialogMotion(
  from: 'middle' | 'bottom' | 'side',
  distance: number,
  open: boolean,
) {
  const [place] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const move = Animated.timing(place, {
      toValue: open ? 1 : 0,
      duration: ms(open && from !== 'middle' ? 340 : LEAVE),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    move.start();
    return () => move.stop();
  }, [open, from, place]);
  const between = (start: number, end: number) =>
    place.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  const style = {
    opacity: place,
    transform: [
      from === 'middle'
        ? { scale: between(0.9, 1) }
        : from === 'bottom'
        ? { translateY: between(distance, 0) }
        : {
            translateX: between(isRtl() ? -distance : distance, 0),
          },
    ],
  };
  return { fade: place, style };
}
