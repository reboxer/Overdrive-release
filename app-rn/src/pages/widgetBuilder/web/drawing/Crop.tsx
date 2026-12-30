// Browser: places the part of a built-in widget's drawing that a car or road layer shows.
import React, { useId } from 'react';
import { ClipPath, Defs, G, Rect } from 'react-native-svg';
import { cropOf, scaleOf, type BuiltLayer } from '../engine/layer';
import { place } from './paint';

export default function Crop({
  layer,
  children,
}: {
  layer: BuiltLayer;
  children: React.ReactNode;
}) {
  const id = useId();
  const [x, y, width, height] = cropOf(layer);
  const to = `translate(${place(layer, 'x', 0)} ${place(layer, 'y', 0)})`;
  return (
    <G
      transform={`${to} scale(${scaleOf(
        layer.vals.scale,
      )}) translate(${-x} ${-y})`}
    >
      <Defs>
        <ClipPath id={id}>
          <Rect {...{ x, y, width, height }} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>{children}</G>
    </G>
  );
}
