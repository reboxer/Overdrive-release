// Car: the live picture on the hardware decoder (OverDriveLiveVideo, LiveVideo.kt).
import React from 'react';
import {
  requireNativeComponent,
  StyleSheet,
  type NativeSyntheticEvent,
  type ViewProps,
} from 'react-native';
import type { LiveStreamProps } from './liveStreamTypes';

interface NativeProps extends ViewProps {
  round: number;
  onFrame: (e: NativeSyntheticEvent<{ width: number; height: number }>) => void;
  onLost: () => void;
  onFail: () => void;
}

const LiveVideo = requireNativeComponent<NativeProps>('OverDriveLiveVideo');

/** There is one decoder here. */
export const prepareDecoder = async (): Promise<'hardware' | 'software'> =>
  'hardware';
/** Moves on to the next decoder; false when there is none. */
export const retireDecoder = () => false;

export default function LiveStream({ onFrame, ...rest }: LiveStreamProps) {
  return (
    <LiveVideo
      {...rest}
      onFrame={e => onFrame(e.nativeEvent.width, e.nativeEvent.height)}
      style={StyleSheet.absoluteFill}
    />
  );
}
