// Car: backup files on the head unit (BackupPackage).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveBackup;

type PickedBackup =
  | { status: 'read'; text: string }
  /** The head unit has no file screen: what the app found itself. */
  | {
      status: 'list';
      folder: string;
      files: { path: string; label: string }[];
    }
  | { status: 'cancelled' | 'invalid' | 'failed' };

/** Asks where to, or saves it in the backups folder and answers with its path. */
export const saveBackup = (
  text: string,
): Promise<{ status: 'saved' | 'cancelled' | 'failed'; path?: string }> =>
  native.save(text);

export const pickBackup = (): Promise<PickedBackup> => native.pick();
export const readBackup = (path: string): Promise<PickedBackup> =>
  native.read(path);
