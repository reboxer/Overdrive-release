// Browser: press anywhere on it, drag it, or use the keys once it has the focus.
import React, { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { clamp } from '@lib/values';
import { percent, type SliderInputProps } from './sliderTypes';

/** The keys, and how many steps each goes. */
const KEYS: Record<string, number> = {
  ArrowUp: 1,
  ArrowRight: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  Home: -Infinity,
  End: Infinity,
};

/** A finger slides this far sideways before the slider follows it. */
const SLOP = 6;
const STOP_MS = 120;
let scrolledAt = -STOP_MS;
window.addEventListener('scroll', () => (scrolledAt = performance.now()), {
  capture: true,
  passive: true,
});

/** React Native Web names the DOM's event. */
type PressEvent = GestureResponderEvent['nativeEvent'] & { type: string };

export default function SliderInput({
  value,
  min,
  max,
  step = 1,
  onChange,
  onRelease,
  onStart,
  disabled,
  label,
  thumb,
  color,
}: SliderInputProps) {
  // Under the finger it follows that, not a value its page rounds.
  const [held, setHeld] = useState<number>();
  const [ring, setRing] = useState(false);
  const box = useRef({ left: 0, width: 1 });
  const last = useRef(value);
  /** A touch that may still turn out to scroll the page. */
  const waiting = useRef<{ x: number; y: number } | null>(null);
  const stopped = useRef(false);

  const move = (to: number) => {
    const steps = Math.round((to - min) / step);
    const most = Math.floor((max - min) / step + 1e-6);
    // Without 0.30000000000000004.
    const next = Number((min + clamp(steps, 0, most) * step).toPrecision(12));
    setHeld(next);
    if (next !== last.current) onChange?.(next);
    last.current = next;
  };
  const follow = (e: GestureResponderEvent) => {
    const { left, width } = box.current;
    const at = (e.nativeEvent.pageX - left - thumb / 2) / (width - thumb);
    move(min + clamp(at, 0, 1) * (max - min));
  };
  const begin = (e: GestureResponderEvent) => {
    onStart?.();
    follow(e);
  };
  const release = () => {
    setHeld(undefined);
    onRelease?.(last.current);
  };
  const shown = held ?? value;
  // React Native Web passes these on; React Native doesn't know them.
  const keys: object = {
    onKeyDown: (e: React.KeyboardEvent) => {
      const { key } = e;
      const page = key === 'PageUp' ? 1 : key === 'PageDown' ? -1 : 0;
      const by = page
        ? page * Math.max(1, Math.round((max - min) / step / 10))
        : KEYS[key];
      if (by === undefined || disabled) return;
      // Not also the page's own keys, or scrolling.
      e.preventDefault();
      e.stopPropagation();
      last.current = shown;
      move(shown + by * step);
    },
    onKeyUp: () => held !== undefined && release(),
  };
  return (
    <View
      role="slider"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={shown}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onStartShouldSetResponder={() => !disabled}
      onResponderTerminationRequest={() => false}
      onResponderGrant={e => {
        box.current = (
          e.currentTarget as unknown as HTMLElement
        ).getBoundingClientRect();
        last.current = value;
        const { type, pageX, pageY } = e.nativeEvent as PressEvent;
        waiting.current = type.startsWith('touch')
          ? { x: pageX, y: pageY }
          : null;
        // A touch that stops a scrolling page sets nothing.
        stopped.current =
          !!waiting.current && performance.now() - scrolledAt < STOP_MS;
        if (!waiting.current) begin(e);
      }}
      onResponderMove={e => {
        if (stopped.current) return;
        const from = waiting.current;
        if (from) {
          const { pageX, pageY } = e.nativeEvent;
          const [dx, dy] = [Math.abs(pageX - from.x), Math.abs(pageY - from.y)];
          // The page scrolls, and the browser goes on telling where the finger is.
          if (dy >= SLOP && dy >= dx) stopped.current = true;
          if (dx < SLOP || stopped.current) return;
        }
        waiting.current = null;
        if (from) begin(e);
        else follow(e);
      }}
      onResponderRelease={e => {
        if (stopped.current) return;
        if (waiting.current) begin(e);
        release();
      }}
      // The page scrolls instead.
      onResponderTerminate={() => {
        if (!waiting.current && !stopped.current) release();
      }}
      onFocus={e =>
        setRing((e.target as unknown as HTMLElement).matches(':focus-visible'))
      }
      onBlur={() => setRing(false)}
      {...keys}
      style={[StyleSheet.absoluteFill, styles.box, !disabled && styles.hand]}
    >
      <View
        pointerEvents="none"
        style={[styles.ends, { marginHorizontal: thumb / 2 }]}
      >
        <View
          style={[
            {
              // Counted from the left in Arabic too.
              position: 'absolute',
              width: thumb,
              height: thumb,
              marginLeft: -thumb / 2,
              borderRadius: thumb / 2,
              backgroundColor: color,
              left: percent(shown, min, max),
            },
            ring && [styles.ring, { outlineColor: color }],
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Up and down still scrolls the page.
  box: { touchAction: 'pan-y', outlineStyle: 'none' } as object,
  hand: { cursor: 'pointer' },
  ends: { flex: 1, justifyContent: 'center' },
  ring: { outlineWidth: 3, outlineStyle: 'solid', opacity: 0.85 },
});
