// Shared: SVG paths for a line that breaks where a value is missing.
type LinePoint = { x: number; y: number | null };

const at = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** The unbroken stretches of the line. */
function runs(points: LinePoint[]): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  let run: { x: number; y: number }[] = [];
  for (const { x, y } of points) {
    if (y !== null) run.push({ x, y });
    else if (run.length) {
      out.push(run);
      run = [];
    }
  }
  if (run.length) out.push(run);
  return out;
}

const through = (run: { x: number; y: number }[]) =>
  run.map(p => at(p.x, p.y)).join('L');

export const linePath = (points: LinePoint[]) =>
  runs(points)
    .map(run => `M${through(run)}`)
    .join('');

/** The same, filled down to base. */
export const areaPath = (points: LinePoint[], base: number) =>
  runs(points)
    .map(
      run =>
        `M${at(run[0].x, base)}L${through(run)}L${at(
          run[run.length - 1].x,
          base,
        )}Z`,
    )
    .join('');
