export type ThemeChoice = 'auto' | 'light' | 'dark';

/** One optional destination of the car rail (NavigationRailCatalog). */
interface NavPin {
  key: string;
  label: string;
  visible: boolean;
  /** Hidden from the new interface's simple menu. */
  advanced: boolean;
}

export interface AppearanceState {
  theme: ThemeChoice;
  /** The display language's name; null while it follows the car. */
  language: string | null;
  languageCount: number;
  newInterface: boolean;
  advanced: boolean;
  /** The drive mode window card shows (BYD100F head units). */
  driveModeWindow: boolean;
  nav: NavPin[];
}

export interface DriveModeWindow {
  /** null when the daemon could not be reached. */
  enabled: boolean | null;
  status: 'OFF' | 'FLOATING' | 'WAITING' | 'NEEDS_RESTART' | 'FAILED' | 'ERROR';
}
