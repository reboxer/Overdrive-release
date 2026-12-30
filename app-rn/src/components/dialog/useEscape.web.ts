// Browser: Escape closes the dialog on top.
import { useEffect } from 'react';
import { useLatest } from '@hooks/useLatest';

const open: { current: () => void }[] = [];

// A text field lets no key past it, so it is seen on the way in, and answered once the field had its say.
window.addEventListener(
  'keydown',
  e => {
    const top = open.at(-1);
    if (e.key === 'Escape' && top)
      setTimeout(() => !e.defaultPrevented && top.current());
  },
  true,
);

// Paper's menus each listen for its release, and would all close at once.
window.addEventListener(
  'keyup',
  e => e.key === 'Escape' && e.stopPropagation(),
  true,
);

export function useEscape(close: () => void): void {
  const latest = useLatest(close);
  useEffect(() => {
    open.push(latest);
    return () => {
      open.splice(open.indexOf(latest), 1);
    };
  }, [latest]);
}
