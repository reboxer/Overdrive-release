// Car: hears the steering-wheel and dash buttons while Key Mapping captures one.
import { DeviceEventEmitter, Linking, NativeModules } from 'react-native';

const native = NativeModules.OverDriveHardwareKeys;

/** Calls back with each button's code; meanwhile the buttons do nothing else. Returns what stops it. */
export function captureKeys(onKey: (keycode: number) => void): () => void {
  const sub = DeviceEventEmitter.addListener('OverDriveHardwareKey', onKey);
  native.setCapture(true);
  return () => {
    sub.remove();
    native.setCapture(false);
  };
}

export const openAccessibilitySettings = (): Promise<void> =>
  Linking.sendIntent('android.settings.ACCESSIBILITY_SETTINGS').catch(
    () => undefined,
  );
