// Shared: draws a line icon: one of Lucide's (lucide.ts) or one of ours (lineIcons.ts).
import React from 'react';

export type LineArt = React.ComponentType<{
  width?: number;
  height?: number;
  color?: string;
  strokeWidth?: number;
}>;

interface Props {
  icon: LineArt;
  size: number;
  color: string;
  strokeWidth?: number;
}

export default function LineIcon({
  icon: Art,
  size,
  color,
  strokeWidth = 2,
}: Props) {
  return (
    <Art width={size} height={size} color={color} strokeWidth={strokeWidth} />
  );
}
