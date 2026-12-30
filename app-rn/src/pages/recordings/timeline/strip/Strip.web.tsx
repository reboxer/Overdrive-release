// Browser: the strip on a canvas, moved with a mouse, fingers, the wheel or the keys.
import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import { tr } from '@i18n/useT';
import { clockOf } from './draw';
import { useStripColours } from './colours';
import {
  fingerDown,
  fingerMove,
  fingerUp,
  jump,
  stepMoment,
  toEnd,
  wheel,
  zoomKey,
} from './input';
import { HEIGHT } from './layout';
import { showFrame } from './loop';
import {
  glideTo,
  resize,
  setFilter,
  setModel,
  setPlayback,
  zoomTo,
} from './motion';
import { createPainter } from './painter.web';
import { createStrip, type Emit, type Strip as StripState } from './state';
import type { StripProps } from './stripTypes';
import { useSpoken } from './useSpoken';

const CANVAS = {
  display: 'block',
  width: '100%',
  height: '100%',
  outlineOffset: -2,
  // Up and down still scrolls the page.
  touchAction: 'pan-y',
  userSelect: 'none',
} as const;

const calm = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Change = (strip: StripState, at: number) => void;

/** The strip and its pictures: one at a time, only while something changes. */
function runStrip(canvas: HTMLCanvasElement, span: number, emit: Emit) {
  const strip = createStrip(emit, calm(), span);
  let painter: ReturnType<typeof createPainter> | null = null;
  let colours: Parameters<typeof createPainter>[1] | null = null;
  let height = HEIGHT;
  let frame = 0;
  let timer = 0;
  const show = () => {
    frame = 0;
    if (!painter || !colours || strip.width < 2) return;
    const at = performance.now();
    const wait = showFrame(strip, painter, colours, height, at);
    clearTimeout(timer);
    if (wait === 0) redraw();
    else if (wait < Infinity) timer = window.setTimeout(redraw, wait);
  };
  const redraw = () => {
    frame ||= requestAnimationFrame(show);
  };
  return {
    strip,
    /** Changes the strip, and shows it. */
    act(change: Change) {
      change(strip, performance.now());
      redraw();
    },
    paintWith(next: NonNullable<typeof colours>) {
      colours = next;
      painter = createPainter(canvas, next);
      this.fit(canvas.clientWidth, canvas.clientHeight);
    },
    fit(width: number, high: number) {
      if (!painter || !width || !high) return;
      height = high;
      painter.width = width;
      painter.height = high;
      resize(strip, (width * HEIGHT) / high);
      // Resizing empties the canvas: drawn at once, it does not blink.
      cancelAnimationFrame(frame);
      show();
    },
    stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    },
  };
}

export default function Strip({ ref, height, span, onEvent }: StripProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<ReturnType<typeof runStrip>>(null);
  const hear = useRef(onEvent);
  hear.current = onEvent;
  const first = useRef(span);
  const colours = useStripColours();
  const [spoken, say] = useSpoken();
  const speak = useRef(say);
  speak.current = say;

  useEffect(() => {
    const el = canvas.current!;
    const made = runStrip(el, first.current, (event, a, b) => {
      if (event === 'spoken')
        speak.current(made.strip.model, a!, b!, clockOf(made.strip, a!));
      else hear.current(event, a, b);
    });
    run.current = made;
    const size = new ResizeObserver(() =>
      made.fit(el.clientWidth, el.clientHeight),
    );
    size.observe(el);
    // React listens to the wheel passively: the page would scroll along.
    const turn = (e: WheelEvent) => {
      e.preventDefault();
      const unit =
        e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
      const [dx, dy] = [e.deltaX * unit, e.deltaY * unit];
      const k = HEIGHT / el.clientHeight;
      const zoom = e.ctrlKey
        ? Math.exp(Math.max(-1, Math.min(1, dy * 0.01)))
        : 1;
      const way = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      made.act((s, at) => wheel(s, way * k, zoom, e.offsetX * k, at));
    };
    el.addEventListener('wheel', turn, { passive: false });
    return () => {
      made.stop();
      size.disconnect();
      el.removeEventListener('wheel', turn);
    };
  }, []);
  useEffect(() => run.current!.paintWith(colours), [colours]);

  const act = (change: Change) => run.current?.act(change);
  useImperativeHandle(ref, () => ({
    setModel: (model, offsets, sameMarks) =>
      act((s, at) => setModel(s, model, offsets, sameMarks, at)),
    setPlayback: (t, playing, speed) =>
      act((s, at) => setPlayback(s, t, playing, speed, at)),
    glideTo: t => act((s, at) => glideTo(s, t, at)),
    setSpan: (to, animate) =>
      act((s, at) =>
        zoomTo(s, to, { x: NaN, t: NaN, asked: false, animate }, at),
      ),
    setFilter: (kinds, alertsOnly) => act(s => setFilter(s, kinds, alertsOnly)),
  }));

  const fingerOf = (e: React.PointerEvent) => {
    const k = HEIGHT / canvas.current!.clientHeight;
    const { offsetX, offsetY } = e.nativeEvent;
    return { id: e.pointerId, x: offsetX * k, y: offsetY * k };
  };
  const move = (e: React.PointerEvent) =>
    act((s, at) => fingerMove(s, fingerOf(e), at));
  const lift = (lost: boolean) => (e: React.PointerEvent) => {
    if (!lost) move(e);
    act((s, at) => fingerUp(s, e.pointerId, lost, at));
  };
  const press = (e: React.KeyboardEvent) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const step = (e.shiftKey ? 60 : 10) * 1000;
    const keys: Record<string, Change> = {
      ArrowLeft: (s, at) => jump(s, s.centre - step, at),
      ArrowRight: (s, at) => jump(s, s.centre + step, at),
      ArrowUp: (s, at) => stepMoment(s, false, at),
      ArrowDown: (s, at) => stepMoment(s, true, at),
      Home: (s, at) => toEnd(s, false, at),
      End: (s, at) => toEnd(s, true, at),
      '+': (s, at) => zoomKey(s, 0.5, at),
      '=': (s, at) => zoomKey(s, 0.5, at),
      '-': (s, at) => zoomKey(s, 2, at),
      _: (s, at) => zoomKey(s, 2, at),
    };
    if (!keys[e.key]) return;
    act(keys[e.key]);
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <View style={{ height }}>
      <canvas
        ref={canvas}
        style={CANVAS}
        role="slider"
        tabIndex={0}
        aria-label={tr('tlview.tabTimeline')}
        aria-valuemin={0}
        aria-valuemax={spoken.max}
        aria-valuenow={spoken.now}
        aria-valuetext={spoken.text}
        onPointerDown={e => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          act((s, at) => fingerDown(s, fingerOf(e), at));
        }}
        onPointerMove={move}
        onPointerUp={lift(false)}
        onPointerCancel={lift(true)}
        onLostPointerCapture={lift(true)}
        onKeyDown={press}
        onContextMenu={e => e.preventDefault()}
      />
    </View>
  );
}
