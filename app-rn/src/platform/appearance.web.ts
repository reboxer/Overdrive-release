// Browser: no car Appearance pane (the web shell has its own theme and language menus).
import type {
  AppearanceState,
  DriveModeWindow,
  ThemeChoice,
} from './appearanceTypes';

const none = () => {
  throw new Error('Appearance is a car pane');
};

export const readAppearance: () => AppearanceState = none;
export const setTheme: (theme: ThemeChoice) => void = none;
export const setInterfaceFlag: (
  key: 'newInterface' | 'advanced',
  on: boolean,
) => Promise<void> = none;
export const setNavVisible: (key: string, visible: boolean) => void = none;
export const resetNav: () => void = none;
export const driveModeWindow: (enable?: boolean) => Promise<DriveModeWindow> =
  none;
