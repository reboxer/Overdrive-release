// Car: saves a file from the car service to Download/OverDrive on the head unit.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveDownloads;

/** The saved file's path, or '' when it could not be saved. */
export function saveFile(path: string, name: string): Promise<string> {
  return native.save(path, name);
}
