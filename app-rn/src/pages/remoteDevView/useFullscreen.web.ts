// Browser: one element on the whole screen; where the browser can't (iPhone), over the whole page.
import { useEffect, useState } from 'react';
import { setImmersive } from '@hooks/immersive';

function leave(setFull: (full: boolean) => void) {
  if (document.fullscreenElement)
    document.exitFullscreen().catch(() => undefined);
  setImmersive(false);
  setFull(false);
}

/** Only while `allowed`; it is left when that ends. */
export function useFullscreen(
  element: React.RefObject<HTMLElement | null>,
  allowed: boolean,
) {
  const [full, setFull] = useState(false);
  const over = () => {
    setImmersive(true);
    setFull(true);
  };
  const enter = () => {
    const el = element.current;
    if (el?.requestFullscreen) el.requestFullscreen().catch(over);
    else over();
  };
  // The browser's own Escape leaves it too.
  useEffect(() => {
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  useEffect(() => {
    if (allowed) return () => leave(setFull);
  }, [allowed]);
  return { full, enter, exit: () => leave(setFull) };
}
