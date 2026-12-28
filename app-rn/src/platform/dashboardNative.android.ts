// Car: what the classic Dashboard does inside the app (OverDriveDashboard): the access code, the clipboard
// and the car picture in the owner's paint.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveDashboard;

export interface AuthInfo {
  deviceId: string;
  /** null until the daemon has written one. */
  secret: string | null;
}

export const dashboardNative = {
  auth: (): Promise<AuthInfo> => native.auth(),
  /** outcome: the end of its toast's name, dashboard.toast_token_*. */
  regenerateToken: (): Promise<{
    outcome: string;
    kind: 'success' | 'warning';
  }> => native.regenerateToken(),
  /** label: what Android calls the copied text. */
  copy: (label: string, text: string): void => native.copy(label, text),
  paintedArt: (
    modelId: string,
    paint: string | null,
    interior: string | null,
    widthPx: number,
    night: boolean,
  ): Promise<string | null> =>
    native.paintedArt(modelId, paint, interior, widthPx, night),
};
