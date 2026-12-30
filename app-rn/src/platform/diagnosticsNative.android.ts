// Car: what the Diagnostics page reads in the app itself (OverDriveDiagnostics).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveDiagnostics;

export interface Health {
  /** The connected Wi-Fi's name. */
  wifi: string | null;
  network: 'wifi' | 'mobile' | 'ethernet' | 'offline';
  tunnel: 'online' | 'connecting' | 'offline';
  /** The camera service's DaemonStatus name. */
  cameraService: string | null;
  /** -1 until the 360 camera has been found. */
  cameraId: number;
  cameraManual: boolean;
}

export interface ClipStorage {
  clips: number;
  usedBytes: number;
  freeBytes: number;
}

/** The battery estimate's file, for when the camera service doesn't answer. */
export interface BatteryFile {
  calibration: number | null;
  nominalKwh: number | null;
  updatedMs: number | null;
  nominalSource: string | null;
}

/** VehicleSetupSnapshot with its detection, and the card's verdict. */
export interface VehicleSetup {
  vehicleType: string | null;
  manufacturer: string;
  model: string;
  product: string;
  device: string;
  androidRelease: string;
  sdkInt: number;
  di5CameraLibrary: boolean;
  aisClientVisible: boolean;
  bmmCameraJar: boolean;
  storageDir: string;
  altMarkerPresent: boolean;
  alternateStorage: boolean;
  storageSplit: boolean;
  configuredCameraMode: string | null;
  appActiveCameraMode: string;
  /** null when the camera service did not say. */
  runningCameraMode: string | null;
  dilink5Mapping: string | null;
  modelId: string | null;
  modelName: string | null;
  modelSource: string;
  nominalKwh: number | null;
  serviceReachable: boolean;
  platform: 'DILINK100' | 'DILINK5' | 'LEGACY' | 'UNKNOWN';
  confidence: 'HIGH' | 'LOW';
  recommendedCameraMode: string | null;
  modelHint: string | null;
  modelHintName: string | null;
  sharedFirmwareFamily: boolean;
  verdict: 'NONE' | 'STORAGE_SPLIT' | 'SERVICE_OFFLINE' | 'SUGGEST' | 'MATCH';
  sharkStorageHint: boolean;
  /** A setup was accepted but did not finish. */
  pending: boolean;
}

export type TrafficState = 'enabled' | 'disabled' | 'unknown';

/** The folder the background services share with the app (ScratchRoot). */
export interface DaemonStorage {
  folder: string;
  standard: string;
  alternate: string;
  useAlternate: boolean;
}

export const diagnosticsNative = {
  health: (): Promise<Health> => native.health(),
  storage: (): Promise<ClipStorage> => native.storage(),
  batteryFile: (): Promise<BatteryFile> => native.batteryFile(),
  vehicleSetup: (): Promise<VehicleSetup> => native.vehicleSetup(),
  /** false on a firmware without BYD's traffic monitor. */
  hasTrafficMonitor: (): Promise<boolean> => native.hasTrafficMonitor(),
  trafficMonitorState: (): Promise<TrafficState> =>
    native.trafficMonitorState(),
  /** The state afterwards, whether the choice was stored so it outlasts a firmware update, and whether this firmware forbids it. */
  setTrafficMonitor: (
    enable: boolean,
  ): Promise<{ state: TrafficState; saved: boolean; blocked: boolean }> =>
    native.setTrafficMonitor(enable),
  /** Its output; rejects with the reason. */
  runCommand: (command: string): Promise<string> => native.runCommand(command),
  /** Drops whatever the console still runs. */
  closeConsole: (): void => native.closeConsole(),
  daemonStorage: (): Promise<DaemonStorage> => native.daemonStorage(),
  /** null, or why it failed. restartApp() finishes a change. */
  switchDaemonStorage: (alternate: boolean): Promise<string | null> =>
    native.switchDaemonStorage(alternate),
  restartApp: (): void => native.restartApp(),
};
