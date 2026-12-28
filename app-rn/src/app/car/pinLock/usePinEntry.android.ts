// Car: typing the PIN (PinLockActivity): it is checked at its full length, or after a short pause from the shortest on.
import { useEffect, useState } from 'react';
import { Animated, AppState } from 'react-native';
import { useLatest } from '@hooks/useLatest';
import { pinLockNative } from '@platform/pinLockNative';
import { unlocked, usePinLock, waitForPin } from './usePinLock';
import { ms } from '@components/motion/motion';

const { minLength, maxLength } = pinLockNative;
const CHECK_AFTER_MS = 750;
/** "Unlocked" stays this long. */
const UNLOCKED_MS = 120;

/** added: the last key was a digit, not a deletion. */
const EMPTY = { pin: '', added: false };

type Phase = 'typing' | 'checking' | 'wrong' | 'unlocked';

const move = (x: Animated.Value, toValue: number, duration: number) =>
  Animated.timing(x, {
    toValue,
    duration: ms(duration),
    useNativeDriver: true,
  });

/** Seconds until a PIN is taken again; 0 when one is. */
function useWait(): number {
  const waitUntil = usePinLock(s => s.waitUntil);
  const [now, setNow] = useState(Date.now);
  const waiting = waitUntil > now;
  useEffect(() => {
    setNow(Date.now());
    if (waitUntil <= Date.now()) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= waitUntil) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [waitUntil]);
  return waiting ? Math.max(1, Math.floor((waitUntil - now) / 1000)) : 0;
}

export function usePinEntry() {
  const [entry, setEntry] = useState(EMPTY);
  const { pin, added } = entry;
  const [phase, setPhase] = useState<Phase>('typing');
  const wait = useWait();
  const [shake] = useState(() => new Animated.Value(0));
  const open = phase === 'typing' || phase === 'wrong';

  const check = async () => {
    setPhase('checking');
    const { result, waitMs } = await pinLockNative
      .verify(pin)
      .catch(() => ({ result: 'wrong' as const, waitMs: 0 }));
    setEntry(EMPTY);
    if (result === 'ok') {
      setPhase('unlocked');
      setTimeout(unlocked, UNLOCKED_MS);
      return;
    }
    if (waitMs > 0) waitForPin(waitMs);
    setPhase(waitMs > 0 ? 'typing' : 'wrong');
    Animated.sequence([
      move(shake, -5, 40),
      move(shake, 5, 60),
      move(shake, 0, 40),
    ]).start();
  };

  const press = (key: string) => {
    if (!open || wait > 0) return;
    setPhase('typing');
    setEntry(e =>
      key === 'back'
        ? { pin: e.pin.slice(0, -1), added: false }
        : { pin: (e.pin + key).slice(0, maxLength), added: true },
    );
  };

  // Each key starts the pause again; after deleting one, nothing is checked until the next.
  useEffect(() => {
    if (!added || pin.length < minLength) return;
    const timer = setTimeout(
      check,
      pin.length === maxLength ? 0 : CHECK_AFTER_MS,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry]);

  const onKey = useLatest(press);
  useEffect(() => {
    const keys = pinLockNative.onKey(key => onKey.current(key));
    // A half-typed PIN doesn't wait for whoever comes back.
    const app = AppState.addEventListener('change', now => {
      if (now !== 'active') setEntry(EMPTY);
    });
    return () => {
      keys.remove();
      app.remove();
    };
  }, [onKey]);

  return { typed: pin.length, phase, wait, shake, press };
}
