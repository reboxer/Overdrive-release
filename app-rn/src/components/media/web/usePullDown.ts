// Browser: the player's header dragged down closes it.
import type React from 'react';
import { useRef, useState } from 'react';

/** This far, or let go this fast (px, px/ms). */
const DISMISS = { far: 120, fast: 0.6 };

export function usePullDown(height: number, onClose: () => void) {
  const drag = useRef<{ x: number; y: number; last: number; at: number }>(null);
  const [pulled, setPulled] = useState<number | null>(null);
  const grab = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[role="button"], button')) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      last: e.clientY,
      at: e.timeStamp,
    };
  };
  const pull = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    const dx = Math.abs(e.clientX - d.x);
    if (pulled === null) {
      if (Math.abs(dy) < 10 && dx < 10) return;
      if (dx > Math.abs(dy) * 1.4) {
        drag.current = null;
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setPulled(dy < 0 ? -Math.sqrt(-dy * 4) : dy);
    d.last = e.clientY;
    d.at = e.timeStamp;
  };
  const letGo = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || pulled === null) return;
    const speed = (e.clientY - d.last) / Math.max(1, e.timeStamp - d.at);
    if (e.clientY - d.y > DISMISS.far || speed > DISMISS.fast) {
      if (document.fullscreenElement) document.exitFullscreen();
      setPulled(height);
      setTimeout(onClose, 280);
    } else setPulled(null);
  };
  return {
    pulled,
    /** For the header; React Native doesn't know pointer events by these types. */
    handlers: {
      onPointerDown: grab,
      onPointerMove: pull,
      onPointerUp: letGo,
      onPointerCancel: letGo,
    } as object,
  };
}
