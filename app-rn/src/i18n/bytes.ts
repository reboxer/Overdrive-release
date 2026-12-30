// Shared: a file size in the app's language ("1.2 GB").
import { numberFormat } from './formats';
import { tr } from './useT';

const UNITS = ['b', 'kb', 'mb', 'gb', 'tb'];

function split(bytes: number): [n: number, unit: number] {
  let n = Number(bytes) || 0;
  let unit = 0;
  while (n >= 1024 && unit < UNITS.length - 1) {
    n /= 1024;
    unit++;
  }
  return [n, unit];
}

const digits = (n: number, decimals: number) =>
  numberFormat({
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(n);

/** `most` decimals under 10. */
export function sizeText(bytes: number, most = 2): string {
  const [n, unit] = split(bytes);
  const decimals = !unit || n >= 100 ? 0 : n >= 10 ? 1 : most;
  return tr(`storage.unit_${UNITS[unit]}`, { n: digits(n, decimals) });
}

/** As the classic car screens write it: "512 B", "3.4 MB", "1.25 GB". */
export function carSizeText(bytes: number): string {
  const [n, unit] = split(bytes);
  return tr(`recording.size_${UNITS[unit]}`, {
    n: digits(n, [0, 1, 1, 2, 2][unit]),
  });
}

/** A recording's size: counted in thousands, with one decimal (RecordingSizeFormatter). */
export function clipSize(bytes: number): string {
  const step = bytes >= 1e9 ? 3 : bytes >= 1e6 ? 2 : bytes >= 1e3 ? 1 : 0;
  return tr(`recording.size_${UNITS[step]}`, {
    n: digits(bytes / 1000 ** step, step ? 1 : 0),
  });
}

/** Memory stays in MB, with a decimal when there is one. */
export const megabytes = (mb: number) =>
  tr('storage.unit_mb', {
    n: numberFormat({ maximumFractionDigits: 1, useGrouping: false }).format(
      mb,
    ),
  });
