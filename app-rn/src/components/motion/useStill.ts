// Shared: follows the system's setting for less movement while the app is open.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { setStill, STILL } from './motion';

/** Styles already drawn keep moving: what uses this has to draw everything again. */
export function useStill(): boolean {
  const [still, setNow] = useState(STILL);
  useEffect(() => {
    const events = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      on => {
        setStill(on);
        setNow(on);
      },
    );
    return () => events.remove();
  }, []);
  return still;
}
