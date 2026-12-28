// Car: the PIN lock's state, as the native side tells it.
import { create } from 'zustand';
import { pinLockNative, type PinLockState } from '@platform/pinLockNative';

interface PinLock {
  /** undefined until the native side has answered. */
  locked?: boolean;
  /** The app was unlocked before, so there is a page to keep. */
  opened: boolean;
  /** No PIN is taken before this time. */
  waitUntil: number;
  /** Counts the times it was told: the lock says it is on screen for each. */
  told: number;
}

export const usePinLock = create<PinLock>(() => ({
  opened: false,
  waitUntil: 0,
  told: 0,
}));

function tell({ locked, waitMs }: PinLockState) {
  usePinLock.setState(s => ({
    locked,
    opened: s.opened || !locked,
    waitUntil: Date.now() + waitMs,
    told: s.told + 1,
  }));
}

export const unlocked = () => tell({ locked: false, waitMs: 0 });

export const waitForPin = (waitMs: number) =>
  usePinLock.setState({ waitUntil: Date.now() + waitMs });

/** Returns how to stop. */
export function watchPinLock(): () => void {
  const sub = pinLockNative.onState(tell);
  // No answer keeps it locked.
  pinLockNative.state().then(tell, () => tell({ locked: true, waitMs: 0 }));
  return () => sub.remove();
}
