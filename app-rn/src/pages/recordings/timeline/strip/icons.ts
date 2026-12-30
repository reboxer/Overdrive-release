// The marks' pictures by kind (KINDS in model.ts), on a 24-unit grid: filled, and drawn with round lines.
const circle = (x: number, y: number, r: number) =>
  `M${x + r} ${y}a${r} ${r} 0 1 1 ${-2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0z`;

export interface MarkIcon {
  fill?: string;
  lines?: string;
  width?: number;
}

export const MARK_ICONS: MarkIcon[] = [
  {
    fill: `M4.8 21c0-4.4 3.2-7.6 7.2-7.6s7.2 3.2 7.2 7.6z${circle(
      12,
      6.5,
      3.6,
    )}`,
  },
  {
    fill: 'M3.5 16.5v-3.6l2-5.2A2.2 2.2 0 0 1 7.6 6.3h8.8a2.2 2.2 0 0 1 2.1 1.4l2 5.2v3.6a1 1 0 0 1-1 1h-1.2a2.3 2.3 0 0 1-4.6 0H10.3a2.3 2.3 0 0 1-4.6 0H4.5a1 1 0 0 1-1-1zM6.6 11.6h10.8l-1.3-3.3H7.9z',
  },
  {
    lines: `M5.8 16l4.2-7.5h5.2l3 7.5M10 8.5l3.4 7.5M13.6 5.5h2.6${circle(
      5.8,
      16,
      3.6,
    )}${circle(18.2, 16, 3.6)}`,
    width: 2.4,
  },
  {
    fill: `M12.3 11.2c3.2 0 5.9 3.8 5.9 6.3 0 1.9-1.7 2.8-3.2 2.3-1.1-.3-1.8-.7-2.7-.7s-1.6.4-2.7.7c-1.5.5-3.2-.4-3.2-2.3 0-2.5 2.7-6.3 5.9-6.3z${circle(
      6,
      10,
      2.3,
    )}${circle(10, 6, 2.3)}${circle(14.6, 6, 2.3)}${circle(18.6, 10, 2.3)}`,
  },
  { lines: 'M2.5 12h3.8l2.4-6 4.6 12 2.4-6h5.8', width: 2.6 },
  {
    fill: 'M3.5 9.2h3.8L12.5 5v14l-5.2-4.2H3.5z',
    lines: 'M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12',
    width: 2,
  },
  {
    fill: 'M12 3l10 18H2zM11 9.5v5.5h2V9.5zM11 16.6v2h2v-2z',
  },
  { fill: 'M12 2.5l7 9.5-7 9.5-7-9.5z' },
  {
    lines:
      'M3.5 17a12 12 0 0 1 17 0M6.8 13.6a7.4 7.4 0 0 1 10.4 0M10 10.3a2.9 2.9 0 0 1 4 0',
    width: 2.4,
  },
];
