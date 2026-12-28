// Shared: a word inside a drawing. On Android react-native-svg draws letter by letter, which tears Arabic and Hebrew
// apart; in a box of a given width it uses Android's own text layout instead.
import React, { type ComponentProps } from 'react';
import { Platform } from 'react-native';
import { Text, TSpan } from 'react-native-svg';

const BOX = 300;
const JOINED = /[\u0590-\u08ff\ufb1d-\ufefc]/;
// The box aligns by reading direction: a line that starts at x must end there from the right.
const IN_BOX = {
  start: { shift: 0, textAnchor: 'end' },
  middle: { shift: -BOX / 2, textAnchor: 'middle' },
  end: { shift: -BOX, textAnchor: 'start' },
} as const;

export default function SvgLabel({
  x = 0,
  textAnchor = 'start',
  children,
  ...rest
}: Omit<ComponentProps<typeof Text>, 'x' | 'textAnchor' | 'children'> & {
  x?: number;
  textAnchor?: keyof typeof IN_BOX;
  children: string;
}) {
  if (Platform.OS === 'web' || !JOINED.test(children))
    return (
      <Text {...rest} x={x} textAnchor={textAnchor}>
        {children}
      </Text>
    );
  const box = IN_BOX[textAnchor];
  return (
    <Text {...rest} x={x + box.shift} textAnchor={box.textAnchor}>
      <TSpan inlineSize={BOX}>{children}</TSpan>
    </Text>
  );
}
