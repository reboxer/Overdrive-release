// Car: the camera settings the app keeps itself, and the camera service's restart (OverDriveCameraMapping).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveCameraMapping;

export interface CameraAppSettings {
  /** The chosen forward dashcam camera; -1 without one. */
  dashcamId: number;
  dashcamManual: boolean;
  /** The one in use, which Auto works out; -1 for none. */
  resolvedDashcamId: number;
  concurrentProbe: boolean;
  encoderLane: boolean;
  recordOnCpu: boolean;
  fastAiCopy: boolean;
}

export const cameraMappingNative = {
  settings: (): Promise<CameraAppSettings> => native.settings(),
  /** -1 is Auto. The camera now in use (-1: none); rejects when it wasn't saved. */
  saveDashcam: (cameraId: number, concurrentProbe: boolean): Promise<number> =>
    native.saveDashcam(cameraId, concurrentProbe),
  /** These resolve whether it was saved; it counts from the camera service's next start. */
  saveEncoderLane: (on: boolean): Promise<boolean> =>
    native.saveEncoderLane(on),
  saveRecordOnCpu: (on: boolean): Promise<boolean> =>
    native.saveRecordOnCpu(on),
  saveFastAiCopy: (on: boolean): Promise<boolean> => native.saveFastAiCopy(on),
  /** Only once the service has agreed (cameraMappingApi.prepareRestart). Rejects when it couldn't be stopped. */
  restartCameraService: (): Promise<void> => native.restartCameraService(),
};
