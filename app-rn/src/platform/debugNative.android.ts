// Car: Debug mode (OverDriveDebug): records technical data on the car until it is switched off.
import { DeviceEventEmitter, NativeModules } from 'react-native';

const native = NativeModules.OverDriveDebug;

export interface DebugState {
  state:
    | 'OFF'
    | 'STARTING'
    | 'LOCAL'
    | 'CONNECTED'
    | 'SAVING'
    | 'EXPORTING'
    | 'SAVED'
    | 'EXPORTED'
    | 'FAILED';
  /** Folder names: yyyyMMdd-HHmmss-…, in UTC. */
  sessions: string[];
  /** MiB to choose from. */
  limits: number[];
  detail: number;
  limit: number;
}

export const debugNative = {
  state: (): Promise<DebugState> => native.state(),
  setOption: (name: 'detail' | 'limit', index: number): void =>
    native.setOption(name, index),
  setOn: (on: boolean): void => native.setOn(on),
  /** Resolves false when there is no screen to choose where to save. */
  export: (session: string, full: boolean): Promise<boolean> =>
    native.export(session, full),
  onState: (listener: (state: DebugState) => void) =>
    DeviceEventEmitter.addListener('OverDriveDebugState', listener),
};
