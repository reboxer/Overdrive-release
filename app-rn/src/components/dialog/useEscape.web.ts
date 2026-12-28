// Browser: Escape closes the dialog on top.
import { useEffect } from 'react';
import { useLatest } from '@hooks/useLatest';

const open: { current: () => void }[] = [];

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.defaultPrevented) open.at(-1)?.current();
});

export function useEscape(close: () => void): void {
  const latest = useLatest(close);
  useEffect(() => {
    open.push(latest);
    return () => {
      open.splice(open.indexOf(latest), 1);
    };
  }, [latest]);
}
