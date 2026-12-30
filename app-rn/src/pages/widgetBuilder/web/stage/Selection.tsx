// Browser: the frame around the selected layer. Tap a layer to select it, drag it to move it, its corners to resize it.
import React, { useCallback, useRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useLatest } from '@hooks/useLatest';
import { useHeldTouch } from '@platform/phoneTouch';
import { changeLayer, select, shiftLayer } from '../actions';
import { useBuilder } from '../builderStore';
import type { Layer } from '../engine/types';
import type { Widget } from '../engine/widget';
import { say } from '../text';
import { handleAt, resized, type Handle } from './resize';

/** Room for the frame around the glass. */
const EDGE = 24;
const MINT = '#5DDBB6';
/** The frame is this far out, and so far outside it a tap still counts. */
const APART = 2;
const REACH = 3;
const CORNER = 5;
/** Around a corner, in the page's pixels. */
const HANDLE_REACH = { touch: 16, mouse: 7 };

function Frame({ widget, selected }: { widget: Widget; selected: number }) {
  const layer = widget.layers[selected];
  if (!layer?.def) return null;
  const [x, y, w, h] = widget.bounds(layer);
  const box = {
    x: x - APART,
    y: y - APART,
    width: w + 2 * APART,
    height: h + 2 * APART,
  };
  return (
    <>
      <Rect
        {...box}
        fill="none"
        stroke={MINT}
        strokeWidth={1.2}
        strokeDasharray={[4, 3]}
      />
      {[0, 1, 2, 3].map(i => (
        <Rect
          key={i}
          x={box.x + (i % 2) * box.width - CORNER / 2}
          y={box.y + (i > 1 ? box.height : 0) - CORNER / 2}
          width={CORNER}
          height={CORNER}
          fill={MINT}
        />
      ))}
    </>
  );
}

/** The topmost layer at a place, or -1. */
const layerAt = (widget: Widget, px: number, py: number) =>
  widget.layers
    .map(l => {
      if (!l.def || l.editorHidden || !widget.visible(l)) return false;
      const [x, y, w, h] = widget.bounds(l);
      return (
        px >= x - REACH &&
        px <= x + w + REACH &&
        py >= y - REACH &&
        py <= y + h + REACH
      );
    })
    .lastIndexOf(true);

/** A press moves this far before it is a drag. */
const SLOP = { touch: 8, mouse: 3 };

interface Held {
  /** Where the press began, on the page and on the glass. */
  x: number;
  y: number;
  touch: boolean;
  hit: number;
  /** The selected layer as it was, which this press may change. */
  layer: Layer | null;
  handle: Handle | null;
  moved: boolean;
}

export default function Selection({
  widget,
  scale,
}: {
  widget: Widget;
  /** How large the glass is drawn. */
  scale: number;
}) {
  const selected = useBuilder(s => s.selected);
  const held = useRef<Held>(null);
  const box = useRef<View>(null);
  const [width, height] = [widget.w + 2 * EDGE, widget.h + 2 * EDGE];

  /** What is at a place in the window. */
  const at = (clientX: number, clientY: number, touch: boolean) => {
    const from = (
      box.current as unknown as HTMLElement
    ).getBoundingClientRect();
    const px = (clientX - from.left) / scale - EDGE;
    const py = (clientY - from.top) / scale - EDGE;
    const now = useBuilder.getState().selected;
    const layer = widget.layers[now];
    const handle =
      layer?.def && !layer.editorHidden
        ? handleAt(
            widget.bounds(layer),
            px,
            py,
            HANDLE_REACH[touch ? 'touch' : 'mouse'] / scale,
          )
        : null;
    return { handle, hit: handle ? now : layerAt(widget, px, py) };
  };

  // A finger on the selected layer changes it; anywhere else it scrolls the page.
  const live = useLatest({ at });
  const holds = useCallback(
    (e: TouchEvent) => {
      if (held.current?.moved) return true;
      if (e.type !== 'touchstart' || e.touches.length !== 1) return false;
      const { clientX, clientY } = e.touches[0];
      const now = useBuilder.getState().selected;
      return now >= 0 && live.current.at(clientX, clientY, true).hit === now;
    },
    [live],
  );
  useHeldTouch(box, holds);

  const grab = (e: GestureResponderEvent) => {
    const { pageX: x, pageY: y, type } = e.nativeEvent as PressEvent;
    const touch = type.startsWith('touch');
    const { hit, handle } = at(x - window.scrollX, y - window.scrollY, touch);
    // A mouse picks and moves in one go; a finger picks with a tap first.
    if (!touch) select(hit);
    const mine = hit >= 0 && (!touch || hit === selected);
    held.current = {
      x,
      y,
      touch,
      hit,
      handle,
      layer: mine ? widget.layers[hit].src : null,
      moved: false,
    };
  };
  const drag = (e: GestureResponderEvent) => {
    const h = held.current;
    if (!h?.layer || e.nativeEvent.touches.length > 1) return;
    const { pageX, pageY } = e.nativeEvent;
    const [dx, dy] = [pageX - h.x, pageY - h.y];
    const slop = SLOP[h.touch ? 'touch' : 'mouse'];
    if (!h.moved && Math.abs(dx) < slop && Math.abs(dy) < slop) return;
    h.moved = true;
    if (!h.handle) return shiftLayer(h.layer, dx / scale, dy / scale, true);
    // The corner follows the finger from where it was, wherever on the handle it was grabbed.
    const [cx, cy] = h.handle.corner;
    changeLayer(resized(h.layer, h.handle, cx + dx / scale, cy + dy / scale));
  };
  const drop = (e: GestureResponderEvent) => {
    const h = held.current;
    held.current = null;
    if (!h?.touch || h.moved) return;
    const { pageX, pageY } = e.nativeEvent;
    const tap =
      Math.abs(pageX - h.x) < SLOP.touch && Math.abs(pageY - h.y) < SLOP.touch;
    if (tap && h.hit !== selected) select(h.hit);
  };
  return (
    <View
      ref={box}
      role="img"
      aria-label={say('preview_aria')}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grab}
      onResponderMove={drag}
      onResponderRelease={drop}
      // The page scrolls instead.
      onResponderTerminate={() => (held.current = null)}
      style={[HOLD, { width, height }]}
    >
      <Svg
        width={width}
        height={height}
        viewBox={`${-EDGE} ${-EDGE} ${width} ${height}`}
        pointerEvents="none"
      >
        <Frame widget={widget} selected={selected} />
      </Svg>
    </View>
  );
}

/** React Native Web names the DOM's event. */
type PressEvent = GestureResponderEvent['nativeEvent'] & { type: string };

const HOLD: object = {
  position: 'absolute',
  left: -EDGE,
  top: -EDGE,
  touchAction: 'pan-y',
};
