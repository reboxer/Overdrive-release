// Car: the app's own session with the car service, as the classic interface has (OverDriveSession). The app never asks
// for the access code.
import { NativeModules } from 'react-native';

/** null while the car service is still starting. */
export function getSession(): Promise<string | null> {
  return NativeModules.OverDriveSession.token(false);
}

/** After a request was refused: a new session to try once more. */
export function renewSession(
  _refused: string | null,
  _reading: boolean,
  _signal?: AbortSignal | null,
): Promise<string | null> {
  return NativeModules.OverDriveSession.token(true);
}
