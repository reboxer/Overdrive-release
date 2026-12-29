import React from 'react';
import { I18nManager } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import icons, { type IconName } from '@generated/icons';
import type { IconNode } from './iconTypes';

interface Props {
  name: IconName;
  color: string;
  size?: number;
  width?: number;
  height?: number;
  /** Inside a part that stays left to right (sides.ts, PLACED): never turned around. */
  placed?: boolean;
}

function renderNodes(
  nodes: IconNode[],
  color: string,
  keyPrefix: string,
): React.ReactNode[] {
  return nodes.map((n, i) => {
    const key = keyPrefix + i;
    if ('nodes' in n) {
      return (
        <G key={key} transform={n.g || undefined}>
          {renderNodes(n.nodes, color, key + '.')}
        </G>
      );
    }
    return (
      <Path
        key={key}
        d={n.d}
        fill={n.fill ? color : 'none'}
        fillOpacity={n.fa}
        fillRule={n.evenOdd ? 'evenodd' : 'nonzero'}
        stroke={n.stroke ? color : undefined}
        strokeWidth={n.sw}
        strokeLinecap={n.cap}
        strokeLinejoin={n.join}
      />
    );
  });
}

/** They point along the line, so they turn around in Arabic and Hebrew (android:autoMirrored). */
const MIRRORED: IconName[] = [
  'arrow_outward',
  'back',
  'chevron_left',
  'chevron_right',
];
const TURNED = I18nManager.isRTL
  ? [{ transform: [{ scaleX: -1 }] }]
  : undefined;

/** One of the app's vector drawables, tinted with a single colour like android:tint. */
export default function Icon({
  name,
  size = 24,
  width,
  height,
  color,
  placed,
}: Props) {
  const icon = icons[name];
  return (
    <Svg
      width={width ?? size}
      height={height ?? size}
      style={!placed && MIRRORED.includes(name) ? TURNED : undefined}
      viewBox={`0 0 ${icon.vw} ${icon.vh}`}
    >
      {renderNodes(icon.nodes, color, '')}
    </Svg>
  );
}
