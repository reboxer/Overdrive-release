// Car: while another app is in front nobody sees the app's own messages, so the system shows them.
import { AppState, ToastAndroid } from 'react-native';

/** Whether the system showed it. */
export function showAway(text: string): boolean {
  if (AppState.currentState !== 'background') return false;
  ToastAndroid.show(text, ToastAndroid.SHORT);
  return true;
}
