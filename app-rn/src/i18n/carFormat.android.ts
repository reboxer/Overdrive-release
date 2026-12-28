// Car: sizes and times the way Android writes them, as on the classic car screens.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveAppearance;

/** "6.8 GB" */
export const carFileSize = (bytes: number) => native.fileSize(bytes) as string;

/** "2 hr. ago" */
export const carRelativeTime = (timeMs: number) =>
  native.relativeTime(timeMs) as string;
