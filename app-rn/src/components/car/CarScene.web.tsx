// Browser: the 3D car, in a frame of its own.
import React, { useEffect, useEffectEvent, useRef } from 'react';
import type { CarSceneProps } from './carSceneTypes';
import { useCarScene } from './useCarScene';

const FILL = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  border: 0,
} as const;

export default function CarScene(props: CarSceneProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const hear = useCarScene(props, toScene =>
    frame.current?.contentWindow?.postMessage(
      { toScene },
      window.location.origin,
    ),
  );
  const answer = useEffectEvent((e: MessageEvent) => {
    if (e.source === frame.current?.contentWindow && e.data?.carScene)
      hear(e.data.carScene);
  });
  useEffect(() => {
    const listen = (e: MessageEvent) => answer(e);
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);
  return (
    <iframe
      ref={frame}
      aria-hidden
      tabIndex={-1}
      title="car"
      src={`/scene/car.html${props.picture ? `?view=${props.picture}` : ''}`}
      style={props.picture ? { ...FILL, pointerEvents: 'none' } : FILL}
    />
  );
}
