// Browser: full screen lies over the page, and takes the whole screen where the browser gives it.
import { useEffect, useEffectEvent } from 'react';

export function useFullScreen(full: boolean, leave: () => void) {
  const left = useEffectEvent(() => {
    if (!document.fullscreenElement) leave();
  });
  useEffect(() => {
    if (!full) return;
    // An iPhone has none; the picture fills the window either way.
    document.documentElement.requestFullscreen?.().catch(() => undefined);
    const changed = () => left();
    document.addEventListener('fullscreenchange', changed);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      if (document.fullscreenElement) document.exitFullscreen();
    };
  }, [full]);
}

export const FULL = {
  position: 'fixed' as 'absolute',
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
  zIndex: 100,
  backgroundColor: '#000000',
} as const;
