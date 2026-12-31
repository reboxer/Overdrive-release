// Shared: draws one of the car app's own icons (appIcons.ts), in a single colour.
import React from 'react';
import { isRtl } from '@theme/sides';
import * as icons from './appIcons';

export type IconName = keyof typeof icons;

interface Props {
  name: IconName;
  color: string;
  size?: number;
  width?: number;
  height?: number;
  /** Inside a part that stays left to right (sides.ts, PLACED): never turned around. */
  placed?: boolean;
}

/** They point along the line, so they turn around in Arabic and Hebrew. */
const MIRRORED: IconName[] = [
  'arrow_outward',
  'back',
  'chevron_left',
  'chevron_right',
];
const TURNED = [{ transform: [{ scaleX: -1 }] }];

export default function Icon({
  name,
  size = 24,
  width = size,
  height = size,
  color,
  placed,
}: Props) {
  const Art = icons[name];
  const turned = !placed && isRtl() && MIRRORED.includes(name);
  return (
    <Art
      width={width}
      height={height}
      color={color}
      style={turned ? TURNED : undefined}
    />
  );
}
