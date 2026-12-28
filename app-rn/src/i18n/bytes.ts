// Shared: a file size in the app's language ("1.2 GB").
import i18next from './index';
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
  n.toLocaleString(i18next.language, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  });

export function sizeText(bytes: number): string {
  const [n, unit] = split(bytes);
  const decimals = !unit || n >= 100 ? 0 : n >= 10 ? 1 : 2;
  return tr(`storage.unit_${UNITS[unit]}`, { n: digits(n, decimals) });
}

/** As the classic car screens write it: "512 B", "3.4 MB", "1.25 GB". */
export function carSizeText(bytes: number): string {
  const [n, unit] = split(bytes);
  return tr(`recording.size_${UNITS[unit]}`, {
    n: digits(n, [0, 1, 1, 2, 2][unit]),
  });
}
