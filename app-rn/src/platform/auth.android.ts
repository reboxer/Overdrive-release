// Car: the app's own session with the car service, as the classic interface has (OverDriveSession).
import { NativeModules } from 'react-native';

/** The app never asks for the access code. */
export const OWN_SESSION = true;

/** null while the car service is still starting. */
export function getSession(): Promise<string | null> {
  return NativeModules.OverDriveSession.token(false);
}

/** After a request was refused: a new session to try once more. */
export function renewSession(): Promise<string | null> {
  return NativeModules.OverDriveSession.token(true);
}
