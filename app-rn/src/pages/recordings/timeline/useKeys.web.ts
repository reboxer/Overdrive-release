// Browser: the timeline from the keyboard.
import { useEffect, useEffectEvent } from 'react';
import type { Session } from './session';
import { MIN, SEC } from './zone';

export function useKeys(
  session: Session,
  on: boolean,
  full: boolean,
  onFull: (full: boolean) => void,
) {
  /** Whether it was one of the timeline's keys. */
  const run = useEffectEvent((e: KeyboardEvent, onButton: boolean) => {
    const step = e.shiftKey ? MIN : 10 * SEC;
    switch (e.key) {
      case 'Escape':
        if (full) onFull(false);
        return full;
      case 'ArrowLeft':
        session.nudge(-step);
        return true;
      case 'ArrowRight':
        session.nudge(step);
        return true;
      case 'ArrowUp':
        session.step(-1);
        return true;
      case 'ArrowDown':
        session.step(1);
        return true;
      case ' ':
        if (!onButton) session.togglePlay();
        return !onButton;
      case '1':
      case '2':
      case '4':
      case '8':
        session.choose({ speed: Number(e.key) });
        return true;
      case 'f':
      case 'F':
        onFull(!full);
        return true;
    }
    return false;
  });
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const at = e.target as HTMLElement | null;
      if (at?.closest?.('input, textarea, select, [role="dialog"]')) return;
      if (run(e, !!at?.closest?.('button, a, [role="button"]')))
        e.preventDefault();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [on]);
}
