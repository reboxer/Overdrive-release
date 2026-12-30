// Car: the clip player's native picture (OverDriveVideo, RecordingVideoManager.kt).
import {
  requireNativeComponent,
  type NativeSyntheticEvent,
  type ViewProps,
} from 'react-native';

export interface Progress {
  position: number;
  duration: number;
  playing: boolean;
}
type Handler<T> = (e: NativeSyntheticEvent<T>) => void;
interface NativeProps extends ViewProps {
  source: string;
  /** Where a source opened now begins (ms), and whether it plays; null: at the start, playing. */
  start: { at: number; play: boolean } | null;
  sidecar: string | null;
  quadrant: string;
  muted: boolean;
  active: boolean;
  onReady: Handler<Progress>;
  onTime: Handler<Progress>;
  onEnd: Handler<Progress>;
  onFail: Handler<object>;
  onPress: Handler<object>;
  onPick: Handler<{ quadrant: string }>;
}

export default requireNativeComponent<NativeProps>('OverDriveVideo');
