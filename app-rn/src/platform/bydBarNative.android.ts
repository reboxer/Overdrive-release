// Car: BYD's bar and the space apps leave above OverDrive's, on Android 10 head units (OverDriveBydBar).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveBydBar;

/** The key of every app's margin. */
export const ALL_APPS = '*';

interface CarApp {
  key: string;
  label: string;
}

export interface BarMargins {
  /** px from the bar's height. */
  all: number;
  apps: (CarApp & { offset: number })[];
}

export const bydBar = {
  available: (): boolean => native.available(),
  repair: (): Promise<'nothing' | 'fixed' | 'failed'> => native.repair(),
  margins: (): Promise<BarMargins> => native.margins(),
  /** null: back to every app's margin. False when it wasn't saved. */
  setMargin: (key: string, offset: number | null): Promise<boolean> =>
    native.setMargin(key, offset),
  /** The apps a driver opens. */
  apps: (): Promise<CarApp[]> => native.apps(),
};
