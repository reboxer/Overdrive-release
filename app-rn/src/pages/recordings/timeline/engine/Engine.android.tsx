// Car: the classic timeline's own player and picture (TimelineVideo.kt), which can zoom to one camera.
import React, { useImperativeHandle, useRef } from 'react';
import {
  findNodeHandle,
  requireNativeComponent,
  UIManager,
  type NativeSyntheticEvent,
  type ViewProps,
} from 'react-native';
import { camText, type Cam } from '../moments';
import type { EngineEvent, EngineProps } from './engineTypes';

interface NativeProps
  extends ViewProps,
    Omit<EngineProps, 'ref' | 'onEvent' | 'volume' | 'style'> {
  cameraNames: string[];
  onEngine: (e: NativeSyntheticEvent<EngineEvent>) => void;
}
const Native = requireNativeComponent<NativeProps>('OverDriveTimelineVideo');

const CAMERAS: Cam[] = ['front', 'right', 'rear', 'left'];

export default function Engine({
  ref,
  onEvent,
  volume: _volume,
  ...props
}: EngineProps) {
  const view = useRef(null);
  useImperativeHandle(
    ref,
    () => {
      const send = (
        command: string,
        ...args: (number | string | boolean)[]
      ) => {
        const node = findNodeHandle(view.current);
        if (node) UIManager.dispatchViewManagerCommand(node, command, args);
      };
      return {
        setData: ({ segments, marks, road, live, loaded }) =>
          send(
            'setData',
            JSON.stringify({
              segments,
              marks,
              road,
              recording: live,
              loaded: loaded.flat(),
            }),
          ),
        seek: t => send('seek', t),
        play: () => send('play'),
        pause: () => send('pause'),
        beginScrub: resume => send('beginScrub', 0, resume),
        endScrub: t => send('endScrub', t),
        follow: (t, inside) => send('follow', t, inside),
        playFrom: t => send('playFrom', t),
      };
    },
    [],
  );
  return (
    <Native
      ref={view}
      {...props}
      cameraNames={CAMERAS.map(c => camText(c).toUpperCase())}
      onEngine={e => onEvent(e.nativeEvent)}
    />
  );
}
