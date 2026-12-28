// Car: which copy of the app this is, and leaving it for the classic interface (OverDriveInterface).
import { NativeModules } from 'react-native';
import { tr } from '@i18n/useT';
import { showToast } from './toast';

/** Shown in Remote Dev View, beside the app on the car's own screen. */
export const isRemote: boolean = NativeModules.OverDriveInterface.remote;

/** Mirrors the app after a change to or from Arabic or Hebrew, by starting it again. */
export function followReadingDirection(): void {
  NativeModules.OverDriveInterface.followReadingDirection();
}

/** The app saves the switch and reopens. */
export function switchToClassic(): void {
  NativeModules.OverDriveInterface.useClassic().catch(() =>
    showToast(tr('about.settings_react_native_switch_failed'), 'error'),
  );
}
