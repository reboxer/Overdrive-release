// Browser: a widget drawn once with sample readings, on the car screen's night or day background.
import React, { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useBuilder } from './builderStore';
import { renderStill, type WidgetDoc } from './engine';
import { howShown } from './signals';

const BACK = {
  night: 'linear-gradient(160deg, #13212A 0%, #0B141A 55%, #070D10 100%)',
  day: 'linear-gradient(160deg, #E9EEEA 0%, #D9E2DD 55%, #C9D4CE 100%)',
};

export default function WidgetStill({
  doc,
  label,
  width,
  height,
  radius = 8,
  pad,
}: {
  /** null leaves the background empty. */
  doc: WidgetDoc | null;
  /** Read aloud; without one it is decoration. */
  label?: string;
  /** Fills the row unless set. */
  width?: number;
  height: number;
  radius?: number;
  pad?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { look, units } = useBuilder(
    useShallow(s => ({
      look: s.look,
      units: s.units,
    })),
  );
  useEffect(() => {
    const el = canvas.current;
    if (!el || !doc) return;
    const watch = new ResizeObserver(() =>
      renderStill(el, doc, { theme: look, units, pad, ...howShown() }),
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [doc, look, units, pad]);
  return (
    <canvas
      ref={canvas}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={!label}
      style={{
        display: 'block',
        flex: 'none',
        width: width ?? '100%',
        height,
        borderRadius: radius,
        background: BACK[look],
      }}
    />
  );
}
