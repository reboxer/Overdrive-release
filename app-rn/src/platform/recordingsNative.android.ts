// Car: sharing recordings with other apps (OverDriveRecordings).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveRecordings;

/** Opens the share sheet; throws when the files can't be shared. */
export function shareClips(paths: string[], title: string): Promise<void> {
  return native.share(paths, title);
}

/** Offers the device's other video players; throws when the clip can't be handed over. */
export function openWith(path: string, title: string): Promise<void> {
  return native.openWith(path, title);
}

type PackFailure = 'download' | 'invalid' | 'storage' | 'share';

/** Fetches an evidence pack and opens the share sheet; '' when it did. */
export function sharePack(
  id: string,
  title: string,
): Promise<'' | PackFailure> {
  return native.sharePack(id, title);
}

/** Fetches one clip of the timeline and opens the share sheet; whether it did. */
export function shareClip(
  id: string,
  size: number,
  title: string,
): Promise<boolean> {
  return native.shareClip(id, size, title);
}

/** Removes a clip's file without the car service. */
export function deleteFile(path: string): Promise<boolean> {
  return native.deleteFile(path);
}
