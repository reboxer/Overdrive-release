// Car: tells when the car is switched on, for what must not stay on the screen while somebody drives.
import { DeviceEventEmitter, NativeModules } from 'react-native';

const native = NativeModules.OverDriveCameraMapping;
let watching = 0;

/** Calls back when the car is switched on; returns how to stop listening. */
export function onIgnition(listener: () => void): () => void {
  const sub = DeviceEventEmitter.addListener('OverDriveIgnitionOn', listener);
  if (watching++ === 0) native.watchIgnition(true);
  return () => {
    sub.remove();
    if (--watching === 0) native.watchIgnition(false);
  };
}
