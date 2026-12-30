// Browser: a widget's layers, one over the other in the order of its file. A layer is drawn again only when it has
// changed.
import React, { memo } from 'react';
import { G } from 'react-native-svg';
import { clamp } from '@lib/values';
import { num } from '../engine/values';
import type { Widget } from '../engine/widget';
import Car from './Car';
import Cell from './Cell';
import { Bar, Pulse, Ring, Shape, Trace, Words } from './gauges';
import type { DrawingProps } from './paint';
import Road from './Road';

const KINDS: Record<string, React.ComponentType<DrawingProps>> = {
  ring: Ring,
  bar: Bar,
  text: Words,
  spark: Trace,
  capsule: Cell,
  pulse: Pulse,
  car: Car,
  road: Road,
  shape: Shape,
};

const One = memo(function One({
  widget,
  layer,
}: DrawingProps & { frame: number }) {
  const opacity = clamp(num(layer.vals.opacity) ?? 1, 0, 1);
  if (!layer.def || layer.editorHidden || !opacity || !widget.visible(layer))
    return null;
  const Kind = KINDS[layer.type];
  return (
    <G opacity={opacity}>
      <Kind widget={widget} layer={layer} />
    </G>
  );
});

export default function Drawing({ widget }: { widget: Widget }) {
  return (
    // Corners as sharp as the car's.
    <G strokeMiterlimit={10}>
      {widget.layers.map((l, i) => (
        <One key={i} widget={widget} layer={l} frame={l.frame} />
      ))}
    </G>
  );
}
