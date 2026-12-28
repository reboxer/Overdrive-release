// Browser: the car's screen with the widget on it, drawn as its readings arrive. Tap a layer to select it, drag it
// or use the arrow keys to move it. Frames run only while something moves.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import i18next from 'i18next';
import { timeOfDay } from '@i18n/dateText';
import { changeLayer, placeKeys, select } from './actions';
import { useBuilder, useWidget } from './builderStore';
import { TYPES, type Layer, type Widget } from './engine';
import { sizeLabel } from './library';
import { frames, isStale, SHARPNESS } from './readings';
import { say } from './text';
import './stage.css';

/** Room for the selection's frame around the glass. */
const EDGE = 24;
const MINT = '#5DDBB6';

function drawSelection(
  c: CanvasRenderingContext2D,
  glass: CanvasRenderingContext2D,
  w: Widget,
  selected: number,
) {
  c.clearRect(-EDGE, -EDGE, w.w + 2 * EDGE, w.h + 2 * EDGE);
  const layer = w.layers[selected];
  if (!layer || layer.error) return;
  const [x, y, width, height] = w.bounds(layer, glass);
  const [left, top, right, bottom] = [
    x - 2,
    y - 2,
    x + width + 2,
    y + height + 2,
  ];
  c.setLineDash([4, 3]);
  c.lineWidth = 1.2;
  c.strokeStyle = MINT;
  c.strokeRect(left, top, right - left, bottom - top);
  c.fillStyle = MINT;
  for (const cx of [left, right])
    for (const cy of [top, bottom]) c.fillRect(cx - 2.5, cy - 2.5, 5, 5);
}

/** Draws the widget into the two canvases for as long as they are on screen. */
function usePainter(
  glass: React.RefObject<HTMLCanvasElement | null>,
  frame: React.RefObject<HTMLCanvasElement | null>,
  { w, h }: { w: number; h: number },
) {
  useEffect(() => {
    const g = glass.current?.getContext('2d');
    const f = frame.current?.getContext('2d');
    if (!g || !f) return;
    const k = window.devicePixelRatio * SHARPNESS;
    g.setTransform(k, 0, 0, k, 0, 0);
    f.setTransform(k, 0, 0, k, EDGE * k, EDGE * k);
    let request = 0;
    let last = 0;
    let drawnAt = 0;
    let dirty = true;
    const paint = (time: number) => {
      request = 0;
      const { widget, selected } = useBuilder.getState();
      // The canvases for its new size are on their way.
      if (widget.w !== w || widget.h !== h) return;
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
      last = time;
      const moving = widget.step(dt);
      if (dirty || (moving && time - drawnAt >= widget.minFrameMs)) {
        g.clearRect(0, 0, w, h);
        widget.draw(g, time);
        drawSelection(f, g, widget, selected);
        drawnAt = time;
        dirty = false;
        frames.drawn++;
      }
      if (moving) request = requestAnimationFrame(paint);
    };
    const wake = () => {
      dirty = true;
      if (request) return;
      last = 0;
      request = requestAnimationFrame(paint);
    };
    wake();
    const stop = useBuilder.subscribe((s, was) => {
      if (s.beat !== was.beat || s.selected !== was.selected) wake();
    });
    return () => {
      stop();
      cancelAnimationFrame(request);
    };
  }, [glass, frame, w, h]);
}

const at = (layer: Layer, key: string) => {
  const v = layer[key];
  return typeof v === 'number' ? v : 0;
};

/** Moves the selected layer from where it was. */
function moveTo(layer: Layer, dx: number, dy: number) {
  const [kx, ky] = placeKeys(layer);
  changeLayer({ [kx]: at(layer, kx) + dx, [ky]: at(layer, ky) + dy });
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function useArrowKeys() {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const onKey = (e: KeyboardEvent) => {
      const arrow = ARROWS[e.key];
      const { doc, selected } = useBuilder.getState();
      const layer = doc.layers[selected];
      const on = e.target as HTMLElement;
      if (
        !arrow ||
        !layer ||
        !TYPES[layer.type] ||
        // Fields, sliders and dialogs have their own use for the arrows.
        on.closest('input, textarea, [role="slider"], [role="dialog"]') ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      moveTo(layer, arrow[0] * step, arrow[1] * step);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused]);
}

function Glass() {
  const widget = useWidget();
  const { name, size, stale, saved } = useBuilder(
    useShallow(s => ({
      name: s.doc.name,
      size: s.doc.size,
      stale: isStale(s),
      saved: s.savedJson,
    })),
  );
  const shell = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; k: number; layer: Layer }>(null);
  const { w, h } = widget;
  usePainter(glass, frame, { w, h });
  // It comes in again once the car holds it.
  const before = useRef(saved);
  useEffect(() => {
    const el = shell.current;
    if (!el || !saved || saved === before.current) return;
    before.current = saved;
    el.classList.remove('is-entering');
    el.getBoundingClientRect();
    el.classList.add('is-entering');
  }, [saved]);

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const g = glass.current?.getContext('2d');
    if (!g) return;
    const k = box.width / (w + 2 * EDGE);
    const x = (e.clientX - box.left) / k - EDGE;
    const y = (e.clientY - box.top) / k - EDGE;
    const hit = widget.layers
      .map(l => {
        if (l.error || l.editorHidden || !widget.visible(l)) return false;
        const [bx, by, bw, bh] = widget.bounds(l, g);
        return (
          x >= bx - 3 && x <= bx + bw + 3 && y >= by - 3 && y <= by + bh + 3
        );
      })
      .lastIndexOf(true);
    select(hit);
    if (hit < 0) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      k,
      layer: widget.layers[hit].src,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [kx, ky] = placeKeys(d.layer);
    const half = (v: number) => Math.round(v * 2) / 2;
    const x = half(at(d.layer, kx) + (e.clientX - d.x) / d.k);
    const y = half(at(d.layer, ky) + (e.clientY - d.y) / d.k);
    const { doc, selected } = useBuilder.getState();
    const now = doc.layers[selected];
    if (now && (at(now, kx) !== x || at(now, ky) !== y))
      changeLayer({ [kx]: x, [ky]: y });
  };
  const drop = () => {
    drag.current = null;
  };

  const px = window.devicePixelRatio * SHARPNESS;
  return (
    <div
      ref={shell}
      className={`wb-gw${stale ? ' is-stale' : ''}`}
      style={{ width: w, height: h }}
    >
      <div className="wb-gw-shadow" />
      <div className="wb-gw-clip">
        <div className="wb-gw-body" />
        <canvas
          ref={glass}
          className="wb-gw-object"
          width={Math.round(w * px)}
          height={Math.round(h * px)}
        />
        <div className="wb-gw-front" />
        <div className="wb-gw-fog">
          <div className="wb-gw-fog-label">◷ {say('stale_label')}</div>
        </div>
        <div className="wb-gw-sheen" />
      </div>
      <canvas
        ref={frame}
        className="wb-sel"
        aria-label={say('preview_aria')}
        width={Math.round((w + 2 * EDGE) * px)}
        height={Math.round((h + 2 * EDGE) * px)}
        style={{ touchAction: 'none' }}
        onPointerDown={pick}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
      />
      <div className="wb-badge" dir={i18next.dir() === 'rtl' ? 'rtl' : 'ltr'}>
        {say('badge', {
          name: name || say('untitled'),
          size: sizeLabel(size),
          w,
          h,
        })}
      </div>
    </div>
  );
}

const ROADS: [string, number][] = [
  ['M-20 300 C 140 250, 220 300, 360 220 S 620 120, 820 150', 16],
  ['M120 -10 C 160 90, 150 180, 260 260 S 420 360, 470 400', 9],
  ['M520 -10 C 500 80, 560 140, 640 200 S 760 260, 820 250', 7],
  ['M-10 120 C 120 140, 260 90, 420 110 S 640 60, 820 70', 5],
  ['M300 -10 L 340 380', 4],
  ['M620 380 C 600 300, 660 260, 820 300', 5],
];

function Screen() {
  const now = new Date();
  return (
    <>
      <svg
        className="wb-map"
        viewBox="0 0 800 372"
        preserveAspectRatio="none"
        aria-hidden
      >
        <g fill="none" stroke="currentColor">
          {ROADS.map(([d, width]) => (
            <path key={d} d={d} strokeWidth={width} />
          ))}
        </g>
        <path
          className="wb-route"
          d={ROADS[0][0]}
          fill="none"
          strokeWidth="4"
        />
        <circle className="wb-pos" cx="360" cy="220" r="7" />
        <circle className="wb-pos-halo" cx="360" cy="220" r="16" />
      </svg>
      <div className="wb-status">
        <div className="wb-clock">{timeOfDay(now.getTime())}</div>
        <div className="wb-date">
          {now.toLocaleDateString(i18next.language, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </div>
        <div className="wb-icons">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="wb-dock" aria-hidden>
        <i className="on" />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    </>
  );
}

export default function Stage() {
  const { look, narrow, zoom } = useBuilder(
    useShallow(s => ({
      look: s.look,
      narrow: s.narrow,
      zoom: s.zoom,
    })),
  );
  const { w, h } = useBuilder(s => s.widget);
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useArrowKeys();
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // Beside it 30 or 14 each side; under it the dock, above it the clock row and its name.
  const [roomW, roomH] = narrow ? [width - 28, 184] : [width - 60, 238];
  const scale = Math.max(
    0.25,
    Math.min(narrow ? 1 : zoom, roomW / (w + 30), roomH / h),
  );
  return (
    <div
      ref={stage}
      className={`wb-stage${narrow ? ' is-narrow' : ''}`}
      data-look={look}
    >
      <Screen />
      <div className="wb-slot" style={{ transform: `scale(${scale})` }}>
        <Glass />
      </div>
    </div>
  );
}
