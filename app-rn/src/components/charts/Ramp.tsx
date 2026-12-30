// Shared: an area filled with colours that run into each other, start to end.
import React, { useId } from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export default function Ramp({ colors }: { colors: string[] }) {
  // Every drawing on a web page shares one set of names.
  const id = `ramp${useId().replace(/\W/g, '')}`;
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          {colors.map((c, i) => (
            <Stop
              key={i}
              offset={i / Math.max(1, colors.length - 1)}
              stopColor={c}
            />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
