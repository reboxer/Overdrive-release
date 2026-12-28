// Shared: a small trend line with a dot on the last value.
import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

interface Props {
  values: number[];
  height: number;
  color: string;
}

export default function Sparkline({ values, height, color }: Props) {
  const [width, setWidth] = useState(0);
  const pad = 4;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const at = values.map((v, i) => ({
    x: pad + (i / Math.max(1, values.length - 1)) * (width - pad * 2),
    y: height - pad - ((v - min) / span) * (height - pad * 2),
  }));
  const last = at[at.length - 1];
  return (
    <View
      style={{ height }}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && last && (
        <Svg width={width} height={height}>
          <Path
            d={at.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('')}
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            fill="none"
          />
          <Circle cx={last.x} cy={last.y} r={3} fill={color} />
        </Svg>
      )}
    </View>
  );
}
