// Car: the native mirror of the cluster (OverDriveClusterMirror), with the resize frame drawn over it.
import type React from 'react';
import {
  codegenNativeCommands,
  requireNativeComponent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { Panel, Window } from '@lib/windowGeometry';

type On<T> = (event: NativeSyntheticEvent<T>) => void;

interface TouchEvent {
  type: 'tap' | 'swipe';
  sx: number;
  sy: number;
  sx2?: number;
  sy2?: number;
  ms?: number;
}

interface ClusterMirrorProps {
  style?: StyleProp<ViewStyle>;
  active: boolean;
  casting: boolean;
  hosted: boolean;
  scaleMode: number;
  touchMode: 'idle' | 'control' | 'adjust';
  aspectLocked: boolean;
  panel: Panel;
  box: Window;
  onMirror: On<{ state: number }>;
  onWindow: On<{
    l: number;
    t: number;
    r: number;
    b: number;
    commit: boolean;
  }>;
  onTouch: On<TouchEvent>;
  onKeyRefused: On<object>;
}

export const ClusterMirrorView = requireNativeComponent<ClusterMirrorProps>(
  'OverDriveClusterMirror',
);
export type MirrorRef = React.ComponentRef<typeof ClusterMirrorView>;

interface MirrorCommands {
  check: (ref: MirrorRef) => void;
  restart: (ref: MirrorRef) => void;
  key: (ref: MirrorRef, code: number) => void;
}

export const Commands = codegenNativeCommands<MirrorCommands>({
  supportedCommands: ['check', 'restart', 'key'],
});

/** Android's KeyEvent codes. */
export const KEY = { BACK: 4, HOME: 3, VOLUME_DOWN: 25, VOLUME_UP: 24 };
