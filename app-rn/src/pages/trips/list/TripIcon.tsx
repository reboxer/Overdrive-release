// Shared: the trip list's line icons (trips.js / trips.html), as shapes so long lists skip SVG parsing.
import React from 'react';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';

const SHAPES = {
  clock: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  bolt: <Path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />,
  battery: (
    <>
      <Rect x="3" y="6" width="16" height="12" rx="2" />
      <Path d="M21 10v4" />
    </>
  ),
  gauge: (
    <>
      <Path d="M4 17a8 8 0 1 1 16 0" />
      <Path d="m12 13 4-4" />
      <Path d="M7 17h10" />
    </>
  ),
  fuel: (
    <>
      <Path d="M3 22h13M5 22V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14" />
      <Path d="M15 6V4a1 1 0 0 1 1-1h0a1 1 0 0 1 1 1v10a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V8.5" />
      <Path d="M7 10h6" />
    </>
  ),
  FLAT: (
    <>
      <Path d="M4 19 8 5" />
      <Path d="m16 5 4 14" />
      <Path d="M12 6v2M12 11v2M12 16v2" />
    </>
  ),
  HILLY: <Path d="m8 3 4 8 5-5 5 15H2L8 3z" />,
  MOUNTAIN_CLIMB: (
    <>
      <Path d="m22 7-8.5 8.5-5-5L2 17" />
      <Path d="M16 7h6v6" />
    </>
  ),
  MOUNTAIN_DESCENT: (
    <>
      <Path d="m22 17-8.5-8.5-5 5L2 7" />
      <Path d="M16 17h6v-6" />
    </>
  ),
  wallet: (
    <>
      <Path d="M4 7a3 3 0 0 1 3-3h11v16H7a3 3 0 0 1-3-3V7z" />
      <Path d="M4 8h14M14 12h7v5h-7a2.5 2.5 0 0 1 0-5z" />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z" />
      <Circle cx="12" cy="11" r="2" />
    </>
  ),
  chevron: <Path d="m9 18 6-6-6-6" />,
  trash: (
    <>
      <Path d="M3 6h18" />
      <Path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <Path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </>
  ),
  noScore: (
    <>
      <Path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <Path d="M3 3v5h5" />
    </>
  ),
  calendar: (
    <>
      <Rect x="3" y="4" width="18" height="17" rx="3" />
      <Line x1="8" y1="2" x2="8" y2="6" />
      <Line x1="16" y1="2" x2="16" y2="6" />
      <Path d="M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01" />
    </>
  ),
  route: (
    <>
      <Circle cx="6" cy="19" r="3" />
      <Path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
      <Circle cx="18" cy="5" r="3" />
    </>
  ),
  star: <Polygon points="12 2 22 8.5 19 20 5 20 2 8.5" />,
};

export type TripIconName = keyof typeof SHAPES;

interface Props {
  name: TripIconName;
  size: number;
  color: string;
  strokeWidth?: number;
}

export default function TripIcon({
  name,
  size,
  color,
  strokeWidth = 2,
}: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SHAPES[name]}
    </Svg>
  );
}
