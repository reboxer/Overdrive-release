// Car: the strip drawn with Skia. It lives on the thread that shows it, so it keeps moving while the page is busy.
import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useManualGesture,
} from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { Canvas, Picture, Skia, type SkPicture } from 'react-native-skia';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { tr } from '@i18n/useT';
import { STILL } from '@components/motion/motion';
import { useStripColours } from './colours';
import { clockOf } from './draw';
import { fingerDown, fingerMove, fingerUp, stepMoment } from './input';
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
import type { StripModel } from './model';
import type { Colours, Painter } from './paint';
import { createPainter } from './painter.android';
import {
  createStrip,
  type Strip as StripState,
  type StripEvent,
} from './state';
import type { StripProps } from './stripTypes';
import { useSpoken } from './useSpoken';

/** Text grows with the system's setting, as far as the rows allow. */
const TEXT = Math.min(PixelRatio.getFontScale(), 1.3);
const STEPS = [{ name: 'increment' as const }, { name: 'decrement' as const }];

interface Run {
  strip: StripState;
  painter: Painter | null;
  colours: Colours | null;
  height: number;
  frame: number;
  timer: number;
  show: () => void;
}
/** Every strip on screen, on the drawing thread only: too much changes in them for shared values. */
declare global {
  var overdriveStrips: Map<number, Run> | undefined;
  /** The engine has it, React Native's types don't. */
  const performance: { now(): number };
}
let ids = 0;

function emptyPicture() {
  const recorder = Skia.PictureRecorder();
  recorder.beginRecording();
  return recorder.finishRecordingAsPicture();
}
const EMPTY = emptyPicture();

function redraw(run: Run): void {
  'worklet';
  if (!run.frame) run.frame = requestAnimationFrame(run.show);
}

function act(id: number, change: (s: StripState, at: number) => void): void {
  'worklet';
  const run = globalThis.overdriveStrips?.get(id);
  if (!run) return;
  change(run.strip, performance.now());
  redraw(run);
}

function start(
  id: number,
  span: number,
  tell: (event: StripEvent, a?: number, b?: number, clock?: string) => void,
): void {
  'worklet';
  const strip = createStrip(
    (event, a, b) =>
      scheduleOnRN(
        tell,
        event,
        a,
        b,
        event === 'spoken' ? clockOf(strip, a!) : undefined,
      ),
    STILL,
    span,
  );
  const run: Run = {
    strip,
    painter: null,
    colours: null,
    height: HEIGHT,
    frame: 0,
    timer: 0,
    show: () => {
      run.frame = 0;
      if (!run.painter || !run.colours || strip.width < 2) return;
      const { painter, colours, height } = run;
      const wait = showFrame(
        strip,
        painter,
        colours,
        height,
        performance.now(),
      );
      clearTimeout(run.timer);
      if (wait === 0) redraw(run);
      else if (wait < Infinity)
        run.timer = setTimeout(() => redraw(run), wait) as unknown as number;
    },
  };
  globalThis.overdriveStrips ??= new Map();
  globalThis.overdriveStrips.set(id, run);
}

function stop(id: number): void {
  'worklet';
  const run = globalThis.overdriveStrips?.get(id);
  if (!run) return;
  cancelAnimationFrame(run.frame);
  clearTimeout(run.timer);
  globalThis.overdriveStrips!.delete(id);
}

export default function Strip({ ref, height, span, onEvent }: StripProps) {
  const [id] = React.useState(() => ++ids);
  const picture = useSharedValue<SkPicture>(EMPTY);
  const model = useRef<StripModel>(null);
  const hear = useRef(onEvent);
  hear.current = onEvent;
  const first = useRef(span);
  const colours = useStripColours();
  const [spoken, say] = useSpoken();
  const speak = useRef(say);
  speak.current = say;

  useEffect(() => {
    const tell = (
      event: StripEvent,
      a?: number,
      b?: number,
      clock?: string,
    ) => {
      if (event === 'spoken') speak.current(model.current, a!, b!, clock!);
      else hear.current(event, a, b);
    };
    scheduleOnUI(start, id, first.current, tell);
    return () => scheduleOnUI(stop, id);
  }, [id]);
  useEffect(() => {
    scheduleOnUI(() => {
      'worklet';
      const run = globalThis.overdriveStrips?.get(id);
      if (!run) return;
      run.colours = colours;
      run.painter = createPainter(colours, TEXT, made => {
        picture.value = made;
      });
      redraw(run);
    });
  }, [id, colours, picture]);

  useImperativeHandle(
    ref,
    () => {
      const change = (how: (s: StripState, at: number) => void) =>
        scheduleOnUI(act, id, how);
      return {
        setModel: (next, offsets, sameMarks) => {
          model.current = next;
          change((s, at) => {
            'worklet';
            setModel(s, next, offsets, sameMarks, at);
          });
        },
        setPlayback: (t, playing, speed) =>
          change((s, at) => {
            'worklet';
            setPlayback(s, t, playing, speed, at);
          }),
        glideTo: t =>
          change((s, at) => {
            'worklet';
            glideTo(s, t, at);
          }),
        setSpan: (to, animate) =>
          change((s, at) => {
            'worklet';
            zoomTo(s, to, { x: NaN, t: NaN, asked: false, animate }, at);
          }),
        setFilter: (kinds, alertsOnly) =>
          change(s => {
            'worklet';
            setFilter(s, kinds, alertsOnly);
          }),
      };
    },
    [id],
  );

  const k = HEIGHT / height;
  const touch = useManualGesture({
    onTouchesDown: e => {
      'worklet';
      for (const f of e.changedTouches)
        act(id, (s, at) =>
          fingerDown(s, { id: f.id, x: f.x * k, y: f.y * k }, at),
        );
    },
    onTouchesMove: e => {
      'worklet';
      for (const f of e.changedTouches)
        act(id, (s, at) =>
          fingerMove(s, { id: f.id, x: f.x * k, y: f.y * k }, at),
        );
    },
    onTouchesUp: e => {
      'worklet';
      for (const f of e.changedTouches)
        act(id, (s, at) => fingerUp(s, f.id, false, at));
    },
    onTouchesCancel: e => {
      'worklet';
      for (const f of e.changedTouches)
        act(id, (s, at) => fingerUp(s, f.id, true, at));
    },
  });
  return (
    <GestureHandlerRootView style={{ height }}>
      <GestureDetector gesture={touch}>
        <View
          style={styles.fill}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={tr('tlview.tabTimeline')}
          accessibilityValue={{ text: spoken.text }}
          accessibilityActions={STEPS}
          onAccessibilityAction={e => {
            const on = e.nativeEvent.actionName === 'increment';
            scheduleOnUI(act, id, (s, at) => {
              'worklet';
              stepMoment(s, on, at);
            });
          }}
          onLayout={e => {
            const { width } = e.nativeEvent.layout;
            scheduleOnUI(() => {
              'worklet';
              const run = globalThis.overdriveStrips?.get(id);
              if (run) run.height = height;
              act(id, s => resize(s, width * k));
            });
          }}
        >
          <Canvas style={styles.fill}>
            <Picture picture={picture} />
          </Canvas>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
