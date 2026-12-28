// Car: whether the app is locked, and the check that unlocks it (OverDrivePinLock).
import { DeviceEventEmitter, NativeModules } from 'react-native';

const native = NativeModules.OverDrivePinLock;

export interface PinLockState {
  locked: boolean;
  /** How long no PIN is taken, after too many wrong ones. */
  waitMs: number;
}

interface PinCheck {
  result: 'ok' | 'wrong' | 'locked';
  waitMs: number;
}

export const pinLockNative = {
  minLength: native.minLength as number,
  maxLength: native.maxLength as number,
  recoveryCommand: native.recoveryCommand as string,
  state: (): Promise<PinLockState> => native.state(),
  /** The lock is on screen, so the native cover over the page can go. */
  shown: (): void => native.shown(),
  /** The short vibration of a keypad key. */
  keyPressed: (): void => native.keyPressed(),
  verify: (pin: string): Promise<PinCheck> => native.verify(pin),
  /** To the car's home screen; the app stays locked. */
  leave: (): void => native.leave(),
  /** Sent on every return to the app. */
  onState: (listener: (state: PinLockState) => void) =>
    DeviceEventEmitter.addListener('OverDrivePinLock', listener),
  /** A digit or "back" from a keyboard or the steering wheel, while locked. */
  onKey: (listener: (key: string) => void) =>
    DeviceEventEmitter.addListener('OverDrivePinKey', listener),
};
