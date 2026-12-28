// Car: what the guide remembers between starts, and where a control is on screen (OverDriveOnboarding).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveOnboarding;

interface GuideStatus {
  /** The first-start guide was finished: it doesn't start by itself again. */
  complete: boolean;
  authorized: boolean;
  modeChosen: boolean;
  vehicleDone: boolean;
  cameraDone: boolean;
  windshieldDone: boolean;
  dashboardDone: boolean;
}

/** DEFERRED: left for later. */
type CameraStep = 'IN_PROGRESS' | 'SAVED_OK' | 'DEFERRED';
export type OperatingMode = 'onAndOff' | 'onOnly';

export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const onboardingNative = {
  status: (): Promise<GuideStatus> => native.status(),
  serviceRunning: (): Promise<boolean> => native.serviceRunning(),
  authorized: (): Promise<boolean> => native.authorized(),
  /** pendingMode: a choice the car hasn't stored yet; the app sends it again on later starts. */
  save: (
    flags: Partial<GuideStatus> & {
      pendingMode?: OperatingMode | null;
      cameraStep?: CameraStep;
    },
  ): void => native.save(flags),
  reset: (): void => native.reset(),
  /** Scrolls the view on screen and says where it is in the app's area; null while it isn't shown. */
  locate: (tag: number): Promise<Place | null> => native.locate(tag),
};
