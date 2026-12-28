// Browser: keys pressed on the page go to the car, except on a button or in a field of the page's own.
import { useEffect } from 'react';
import { pressKey, typeText, useDevView } from './devView';

const KEYS: Record<string, string> = {
  Escape: 'back',
  Backspace: 'delete',
  Enter: 'enter',
  Tab: 'tab',
  ArrowUp: 'dpad_up',
  ArrowDown: 'dpad_down',
  ArrowLeft: 'dpad_left',
  ArrowRight: 'dpad_right',
};
const OWN = 'button, [role="button"], a, input, textarea, select';

/** field: the hidden one that brings up a phone's keyboard; it sends its own text. leave: what Escape does first. */
export function useRemoteKeys(
  field: React.RefObject<HTMLTextAreaElement | null>,
  leave: (() => void) | null,
) {
  const running = useDevView(s => s.phase === 'running');
  useEffect(() => {
    if (!running) return;
    const press = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const inField = e.target === field.current;
      if (e.key === 'Escape' && leave) leave();
      else if (!inField && (e.target as Element | null)?.closest?.(OWN)) return;
      else if (KEYS[e.key]) pressKey(KEYS[e.key]);
      else if (!inField && e.key.length === 1) typeText(e.key);
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [running, field, leave]);
}
