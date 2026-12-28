// Car: Settings > Appearance reads and saves through the app, like the classic pane.
import { NativeModules } from 'react-native';
import type {
  AppearanceState,
  DriveModeWindow,
  ThemeChoice,
} from './appearanceTypes';

const native = NativeModules.OverDriveAppearance;

/** Synchronous: prefs and the cached config, so the pane has them on its first frame. */
export function readAppearance(): AppearanceState {
  return native.read() as AppearanceState;
}

/** The app then recreates the screen in the new colours. */
export function setTheme(theme: ThemeChoice): void {
  native.setTheme(theme);
}

/** Rejects when the config write fails. */
export function setInterfaceFlag(
  key: 'newInterface' | 'advanced',
  on: boolean,
): Promise<void> {
  return native.setFlag(key, on);
}

export function setNavVisible(key: string, visible: boolean): void {
  native.setNavVisible(key, visible);
}

export function resetNav(): void {
  native.resetNav();
}

export interface Languages {
  /** Each in its own script. */
  languages: { tag: string; name: string }[];
  /** A tag, or "auto". */
  chosen: string;
  inUse: string;
}

export function languages(): Promise<Languages> {
  return native.languages();
}

/** Saves the language (or "auto"); every screen is then redrawn in it. */
export function setLanguage(tag: string): void {
  native.setLanguage(tag);
}

/** Reads the drive mode window status (enable undefined) or switches it. */
export function driveModeWindow(enable?: boolean): Promise<DriveModeWindow> {
  return native.driveModeWindow(enable ?? null);
}
