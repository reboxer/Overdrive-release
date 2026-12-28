// Browser: the car's picture; presses and drags on it go to the car.
import React, { useRef } from 'react';
import { clamp } from '@lib/values';
import { say, send, setCanvas, useDevView } from './devView';

const MOVE_MS = 50;

/** Where on the picture, 0 to 1; it is centred in the canvas's box, with bars beside it. */
function place(e: React.PointerEvent<HTMLCanvasElement>) {
  const el = e.currentTarget;
  const box = el.getBoundingClientRect();
  const scale = Math.min(box.width / el.width, box.height / el.height);
  const at = (from: number, start: number, room: number, size: number) =>
    clamp((from - start - (room - size * scale) / 2) / (size * scale), 0, 1);
  return {
    x: at(e.clientX, box.left, box.width, el.width),
    y: at(e.clientY, box.top, box.height, el.height),
  };
}

export default function Picture() {
  const shown = useDevView(s => s.picture);
  const down = useRef(false);
  const movedAt = useRef(0);
  const lift =
    (phase: 'up' | 'cancel') => (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!down.current || !e.isPrimary) return;
      down.current = false;
      send({ type: 'touch', phase, ...place(e) });
    };
  return (
    <canvas
      ref={setCanvas}
      width={960}
      height={540}
      role="img"
      aria-label={say('aria_live')}
      style={{ ...look, display: shown ? 'block' : 'none' }}
      onPointerDown={e => {
        if (!e.isPrimary) return;
        down.current = true;
        // The drag goes on outside the picture.
        e.currentTarget.setPointerCapture(e.pointerId);
        send({ type: 'touch', phase: 'down', ...place(e) });
      }}
      onPointerMove={e => {
        const now = Date.now();
        if (!down.current || !e.isPrimary || now - movedAt.current < MOVE_MS)
          return;
        movedAt.current = now;
        send({ type: 'touch', phase: 'move', ...place(e) });
      }}
      onPointerUp={lift('up')}
      onPointerCancel={lift('cancel')}
    />
  );
}

const look: React.CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  userSelect: 'none',
  touchAction: 'none',
  cursor: 'crosshair',
};
