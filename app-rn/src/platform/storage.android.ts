// Car: small choices, kept across restarts (OverDriveStorage).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveStorage;
const values = new Map<string, string>(Object.entries(native.values ?? {}));

export const remembered = (key: string): string | null =>
  values.get(key) ?? null;

export function remember(key: string, value: string): void {
  if (values.get(key) === value) return;
  values.set(key, value);
  native.set(key, value);
}
