// Car: the 3D car drawn natively (OverDriveCarScene, car/CarSceneManager.kt).
import React, { useRef } from 'react';
import {
  codegenNativeCommands,
  requireNativeComponent,
  StyleSheet,
  type HostComponent,
  type NativeSyntheticEvent,
  type ViewProps,
} from 'react-native';
import type { CarSceneProps } from './carSceneTypes';
import { useCarScene } from './useCarScene';

interface NativeProps extends ViewProps {
  fromAbove: boolean;
  onMessage: (e: NativeSyntheticEvent<{ text: string }>) => void;
}
type SceneRef = React.ElementRef<HostComponent<NativeProps>>;

const NativeScene = requireNativeComponent<NativeProps>('OverDriveCarScene');
const { post: postTo } = codegenNativeCommands<{
  post: (view: SceneRef, text: string) => void;
}>({ supportedCommands: ['post'] });

export default function CarScene(props: CarSceneProps) {
  const view = useRef<SceneRef>(null);
  const hear = useCarScene(props, m => {
    if (view.current) postTo(view.current, JSON.stringify(m));
  });
  return (
    <NativeScene
      ref={view as never}
      fromAbove={props.picture === 'top'}
      pointerEvents={props.picture ? 'none' : 'auto'}
      onMessage={e => hear.current(JSON.parse(e.nativeEvent.text))}
      style={StyleSheet.absoluteFill}
    />
  );
}
