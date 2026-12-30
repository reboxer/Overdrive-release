// Car: Settings → ADB (OverDriveAdbSettings, the copy of SettingsAdbFragment). The native side makes every
// check and names the texts; the pane draws the snapshot and asks the questions.
import { DeviceEventEmitter, NativeModules } from 'react-native';
import type { AppText } from '@i18n/appText';

const native = NativeModules.OverDriveAdbSettings;

export type AdbAction =
  | 'recover'
  | 'cancelRecovery'
  | 'enable'
  | 'developerPage'
  | 'diagnostics'
  | 'restore'
  | 'export'
  | 'classicRestart'
  | 'bydScreen';

export type AdbButton = Exclude<AdbAction, 'cancelRecovery' | 'bydScreen'>;

export interface AdbState {
  /** groupDiLink5AdbEnablement: the recovery and manual cards. */
  enablementVisible: boolean;
  recoveryVisible: boolean;
  /** groupDiLink5AdbTlsAdvanced: the auto-confirm switch. */
  tlsVisible: boolean;
  classicVisible: boolean;
  /** groupAdbManualTools and groupAdbManualAdvanced. */
  manualVisible: boolean;
  /** tvAdbRecoveryAvailability: shown while the settings permission is missing. */
  permissionNoteVisible: boolean;
  /** OverDrive stopped Android from forgetting ADB keys. */
  keysKept: boolean;
  autoRestore: boolean;
  autoRestoreEnabled: boolean;
  dialogConfirm: boolean;
  dialogConfirmEnabled: boolean;
  status: AppText;
  cancelVisible: boolean;
  enabled: Partial<Record<AdbButton, boolean>>;
  summary: AppText;
  details: AppText;
}

/** A confirmation the module needs before it acts; answer it with its token. */
export interface AdbQuestion {
  token: number;
  title: AppText;
  message: AppText;
  confirmLabel: AppText;
}

export const adbNative = {
  state: (): Promise<AdbState> => native.state(),
  /** Turning it on resolves the classic confirmation to ask. */
  setAutomaticRestore: (enabled: boolean): Promise<AdbQuestion | null> =>
    native.setAutomaticRestore(enabled),
  setDialogAutoConfirm: (enabled: boolean): void =>
    native.setDialogAutoConfirm(enabled),
  /** Resolves the classic confirmation to ask first, where the classic pane asks one. */
  action: (name: AdbAction): Promise<AdbQuestion | null> => native.action(name),
  /** Runs (confirmed) or drops the work a question is holding. */
  answer: (token: number, confirmed: boolean): void =>
    native.answer(token, confirmed),
  onState: (listener: (state: AdbState) => void) =>
    DeviceEventEmitter.addListener('OverDriveAdbState', listener),
};
