// Browser: the frame around the selected layer. Tap a layer to select it, drag it to move it.
import React, { useRef } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { select, shiftLayer } from '../actions';
import { useBuilder } from '../builderStore';
import type { Layer } from '../engine/types';
import type { Widget } from '../engine/widget';
import { say } from '../text';

/** Room for the frame around the glass. */
const EDGE = 24;
const MINT = '#5DDBB6';
/** The frame is this far out, and so far outside it a tap still counts. */
const APART = 2;
const REACH = 3;
const CORNER = 5;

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

export default function Selection({
  widget,
  scale,
}: {
  widget: Widget;
  /** How large the glass is drawn. */
  scale: number;
}) {
  const selected = useBuilder(s => s.selected);
  const held = useRef<{ x: number; y: number; layer: Layer }>(null);
  const [width, height] = [widget.w + 2 * EDGE, widget.h + 2 * EDGE];

  const grab = (e: GestureResponderEvent) => {
    const { pageX: x, pageY: y } = e.nativeEvent;
    const box = (
      e.currentTarget as unknown as HTMLElement
    ).getBoundingClientRect();
    const hit = layerAt(
      widget,
      (x - window.scrollX - box.left) / scale - EDGE,
      (y - window.scrollY - box.top) / scale - EDGE,
    );
    select(hit);
    held.current = hit < 0 ? null : { x, y, layer: widget.layers[hit].src };
  };
  const drag = (e: GestureResponderEvent) => {
    if (!held.current) return;
    const { x, y, layer } = held.current;
    const { pageX, pageY } = e.nativeEvent;
    shiftLayer(layer, (pageX - x) / scale, (pageY - y) / scale, true);
  };
  const drop = () => {
    held.current = null;
  };
  return (
    <View
      role="img"
      aria-label={say('preview_aria')}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grab}
      onResponderMove={drag}
      onResponderRelease={drop}
      onResponderTerminate={drop}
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

/** A finger on it moves layers, not the page. */
const HOLD: object = {
  position: 'absolute',
  left: -EDGE,
  top: -EDGE,
  touchAction: 'none',
};
