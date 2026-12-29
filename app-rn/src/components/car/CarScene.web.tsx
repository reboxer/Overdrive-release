// Browser: the 3D car.
import React, { useEffect, useRef } from 'react';
import type { CarSceneProps } from './carSceneTypes';
import { useCarScene } from './useCarScene';
import type { createCarScene } from './web/carScene';

const FILL = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  outline: 'none',
} as const;
const PICTURE = { ...FILL, pointerEvents: 'none' } as const;

export default function CarScene(props: CarSceneProps) {
  const { picture } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createCarScene>>(null);
  const hear = useCarScene(props, m => scene.current?.hear(m));
  useEffect(() => {
    let left = false;
    // Only loaded once a car is shown: three.js is large.
    Promise.all([import('./web/carScene'), import('./web/surround')])
      .then(([{ createCarScene }, { createSurround }]) => {
        if (left) return;
        scene.current = createCarScene(canvas.current!, {
          picture,
          surround: createSurround,
          tell: s => hear.current(s),
        });
        hear.current({ state: 'ready' });
      })
      .catch(() => !left && hear.current({ state: 'error', why: 'engine' }));
    return () => {
      left = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [picture, hear]);
  return <canvas ref={canvas} aria-hidden style={picture ? PICTURE : FILL} />;
}
