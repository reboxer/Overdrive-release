// Car: the clips BYD's own dashcam keeps on the microSD card (OverDriveFactoryDvr).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveFactoryDvr;

export interface FactoryClip {
  path: string;
  name: string;
  relativePath: string;
  size: number;
  modified: number;
}

export interface FactoryScan {
  status: 'OK' | 'NO_CARD' | 'NOT_FOUND' | 'UNREADABLE';
  folder: string | null;
  /** Newest first; total counts the older ones left out too. */
  clips: FactoryClip[];
  total: number;
  /** Some folders couldn't be read in full. */
  partial: boolean;
}

export const scanFactoryClips = (): Promise<FactoryScan> => native.scan();

/** Where a copy goes; null when nothing was picked. Throws without a file picker. */
export const pickDestination = (name: string): Promise<string | null> =>
  native.pickDestination(name);

export const copyClip = (path: string, destination: string): Promise<boolean> =>
  native.copy(path, destination);
