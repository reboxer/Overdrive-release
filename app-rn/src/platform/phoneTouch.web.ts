// Browser: a phone's or tablet's screen: one finger scrolls the page.
import { useEffect, type RefObject } from 'react';
import type { View } from 'react-native';

/** hover: none too: a touch screen with a pen says its pointer is fine. */
export const PHONE_TOUCH =
  navigator.maxTouchPoints > 0 &&
  (matchMedia('(pointer: coarse)').matches ||
    matchMedia('(hover: none)').matches);

/** Keeps the page still for the touches that `holds` says yes to. */
export function useHeldTouch(
  ref: RefObject<View | null>,
  holds: (e: TouchEvent) => boolean,
  on = true,
): void {
  useEffect(() => {
    const box = ref.current as unknown as HTMLElement | null;
    if (!box || !on) return;
    const hold = (e: TouchEvent) => {
      if (e.cancelable && holds(e)) e.preventDefault();
    };
    box.addEventListener('touchstart', hold, { passive: false });
    box.addEventListener('touchmove', hold, { passive: false });
    return () => {
      box.removeEventListener('touchstart', hold);
      box.removeEventListener('touchmove', hold);
    };
  }, [ref, holds, on]);
}
