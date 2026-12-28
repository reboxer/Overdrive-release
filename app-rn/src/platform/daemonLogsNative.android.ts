// Car: a service's log, shared as a file or uploaded for a short code (OverDriveDaemonLogs).
import { NativeModules } from 'react-native';
import type { AppText } from '@i18n/appText';

const native = NativeModules.OverDriveDaemonLogs;

export interface LogAbout {
  /** Its guidance: daemons.logs_desc_<key>_…, or null. */
  key: string | null;
  canUpload: boolean;
}

export const daemonLogsNative = {
  about: (id: string): Promise<LogAbout> => native.about(id),
  upload: (id: string): Promise<{ code?: string; error?: string | null }> =>
    native.upload(id),
  /** The message to show when it can't be shared, else null. */
  share: (id: string): Promise<AppText | null> => native.share(id),
};
