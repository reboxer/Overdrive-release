// Car: what the vehicle setup assistant needs from the app itself (OverDriveVehicleSetup).
import { NativeModules } from 'react-native';
import type { AppText } from '@i18n/appText';

const native = NativeModules.OverDriveVehicleSetup;

export interface Car {
  id: string;
  name: string;
  nominalKwh: number | null;
}

export interface HeadUnit {
  platform: 'DILINK100' | 'DILINK5' | 'LEGACY' | 'UNKNOWN';
  /** The car the head unit names. */
  modelHint: string | null;
  /** The car chosen before. */
  modelId: string | null;
  /** null when the camera service did not say. */
  runningCameraMode: string | null;
  dilink5Mapping: string | null;
  di5CameraLibrary: boolean;
  /** The app and the camera service use different folders. */
  storageSplit: boolean;
}

/** CHECK and REPAIR switch the folder only when the standard one turns out to be locked. */
type StorageStep = 'NONE' | 'CHECK' | 'REPAIR';

/** VehicleSetupPlan: what applying would change. */
export interface Plan {
  cameraMode: string;
  modeSource:
    | 'OVERRIDE'
    | 'DETECTED'
    | 'UNSUPPORTED'
    | 'MODEL'
    | 'CURRENT'
    | 'DEFAULT';
  storage: StorageStep;
  changeModel: boolean;
  changeCameraMode: boolean;
}

/** An accepted setup (VehicleSetupJournal); kept until it is finished, over restarts too. */
export interface Setup {
  /** null: the car isn't listed, the saved one stays. */
  modelId: string | null;
  cameraMode: string;
  storage: StorageStep;
  fromGuide: boolean;
}

export interface PendingSetup extends Setup {
  /** The ignition interrupted it: ask before going on. */
  deferred: boolean;
  /** This start is the restart its own storage step made: go on without asking. */
  goOn: boolean;
}

export const vehicleSetupNative = {
  cars: (): Promise<Car[]> => native.cars(),
  probe: (): Promise<HeadUnit> => native.probe(),
  /** From the last probe. modelId null: not listed; cameraMode: chosen by hand, or null. */
  plan: (modelId: string | null, cameraMode: string | null): Promise<Plan> =>
    native.plan(modelId, cameraMode),
  pending: (): Promise<PendingSetup | null> => native.pending(),
  accept: (setup: Setup): Promise<boolean> => native.accept(setup),
  /** Forgets that the ignition interrupted it. */
  goOn: (): void => native.goOn(),
  /** The car was switched on. */
  interrupt: (): void => native.interrupt(),
  /** Done or given up: nothing is left to go on with. */
  finish: (
    success: boolean,
    fromGuide: boolean,
    cameraMode: string | null,
  ): Promise<void> => native.finish(success, fromGuide, cameraMode),
  /** What is stored now, and whether the camera service still has to restart for it. */
  saved: (): Promise<{
    modelId: string | null;
    cameraMode: string | null;
    restartOwed: boolean;
  }> => native.saved(),
  setRestartOwed: (owed: boolean): Promise<void> => native.setRestartOwed(owed),
  /** The camera service's process ids; null when ADB doesn't answer. */
  cameraPids: (): Promise<string[] | null> => native.cameraPids(),
  /** Also clears an earlier stop: only when the user asks for it. */
  startService: (): void => native.startService(),
  /** After `restarting` the app restarts by itself. */
  switchStorage: (
    storage: StorageStep,
  ): Promise<{
    state: 'skipped' | 'failed' | 'stopped' | 'restarting';
    detail: AppText | null;
  }> => native.switchStorage(storage),
};
