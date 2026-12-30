// Car: Settings → Status overlay and its Remote communication card (OverDriveOverlay).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveOverlay;

export interface OverlayState {
  camera: boolean;
  replay: boolean;
  trip: boolean;
  /** The wireless charging pad. */
  wireless: boolean;
  roadSense: boolean;
  /** RoadSense itself is on; its row is dimmed otherwise. */
  roadSenseMaster: boolean;
  /** Stored opacity percent, 20-100 (the sliders show transparency). */
  chipOpacity: number;
  iconOpacity: number;
  iconSizeDp: number;
}

export type OverlayFlag =
  | 'cameraVisible'
  | 'replayVisible'
  | 'tripVisible'
  | 'wirelessVisible';
export type OverlayInt = 'chipOpacity' | 'iconOpacity' | 'iconSizeDp';

export interface RemoteState {
  overlayAllowed: boolean;
  /** Missing when the settings could not be read. */
  voice?: boolean;
  listener?: boolean;
  messages?: boolean;
  emergency?: boolean;
  outputOverride?: boolean;
  outputLevel?: number;
  channel?: 'media' | 'navigation';
}

export type RemoteField =
  | 'voice'
  | 'listener'
  | 'messages'
  | 'emergency'
  | 'outputOverride'
  | 'outputLevel'
  | 'channel';

export const overlayNative = {
  state: (): Promise<OverlayState> => native.state(),
  /** Resolves whether it was saved. */
  setFlag: (key: OverlayFlag, value: boolean): Promise<boolean> =>
    native.setFlag(key, value),
  setRoadSense: (visible: boolean): Promise<boolean> =>
    native.setRoadSense(visible),
  setInt: (key: OverlayInt, value: number): Promise<boolean> =>
    native.setInt(key, value),
  preview: (key: OverlayInt, value: number): void => native.preview(key, value),
  clearPreview: (key: OverlayInt | 'all'): void => native.clearPreview(key),
  remote: (): Promise<RemoteState> => native.remote(),
  /** Resolves whether it was saved; a failure already showed the toast. */
  setRemote: (
    field: RemoteField,
    value: boolean | number | string,
  ): Promise<boolean> => native.setRemote(field, value),
  testSpeaker: (): void => native.testSpeaker(),
  testMessage: (): void => native.testMessage(),
  openOverlayPermission: (): void => native.openOverlayPermission(),
};
