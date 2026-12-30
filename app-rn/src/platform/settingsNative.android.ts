// Car: what the classic Settings panes do inside the app (OverDriveSettings): Security, Privacy & data, the
// Service mode date picker.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveSettings;

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export interface SecurityState {
  pinEnabled: boolean;
  /** -1: never by time. */
  autoLockMs: number;
  /** The native vehicle profile group shows only where the head unit supports it. */
  nativeAvailable: boolean;
  nativeEnabled: boolean;
  recoveryCommand: string;
  /** The PIN's length limits. */
  pinMin: number;
  pinMax: number;
}

/** PinManager's answers: verify gives ok, wrong, locked or not_enabled; a failed save is persist. */
type PinResult = 'ok' | 'wrong' | 'locked' | 'not_enabled' | 'persist';

/** settings.native_vehicle_result_… */
type ActionResult = 'completed' | 'accepted' | 'rejected' | 'unknown';

export interface ClipStorage {
  clips: number;
  bytes: number;
}

export const settingsNative = {
  /** Null while the recordings index is down. */
  privacyStorage: (): Promise<ClipStorage | null> => native.privacyStorage(),
  logLevel: (): Promise<LogLevel> => native.logLevel(),
  /** Resolves false when it could not be saved. */
  setLogLevel: (level: LogLevel): Promise<boolean> => native.setLogLevel(level),
  screenshotPrivacy: (): Promise<boolean> => native.screenshotPrivacy(),
  /** Resolves the state the switch should show (the old one if saving failed). */
  setScreenshotPrivacy: (enabled: boolean): Promise<boolean> =>
    native.setScreenshotPrivacy(enabled),
  security: (): Promise<SecurityState> => native.security(),
  // The Security dialogs' work (SecurityActions), one call at a time in order.
  pinEnabled: (): Promise<boolean> => native.pinEnabled(),
  setPin: (pin: string): Promise<'ok' | 'persist'> => native.setPin(pin),
  verifyPin: (pin: string): Promise<PinResult> => native.verifyPin(pin),
  /** Verifies, then turns the lock off. */
  disablePin: (pin: string): Promise<PinResult> => native.disablePin(pin),
  setAutoLock: (ms: number): Promise<void> => native.setAutoLock(ms),
  /** False when the head unit has no country code tool. */
  openCountryCodeTool: (): Promise<boolean> => native.openCountryCodeTool(),
  nativeProfile: (): Promise<{ available: boolean; enabled: boolean } | null> =>
    native.nativeProfile(),
  /** False when it could not be saved. */
  setNativeProfile: (enabled: boolean): Promise<boolean> =>
    native.setNativeProfile(enabled),
  /** settings.native_vehicle_<id>; null when the profile is unavailable. */
  nativeActions: (): Promise<string[] | null> => native.nativeActions(),
  /** Sends one vehicle action; resolves how it went, or null when it was not sent. */
  runNativeAction: (id: string): Promise<ActionResult | null> =>
    native.runNativeAction(id),
};
