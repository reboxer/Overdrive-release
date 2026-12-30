// Browser: takes the car's raw H.264 stream apart. Each unit begins with a start code (00 00 01 or 00 00 00 01).

export const UNIT = { picture: 1, keyPicture: 5, sps: 7, pps: 8 };
/** Baseline 3.1, which the car asks its encoder for. */
export const BASELINE = 'avc1.42C01F';

/** Views on the data, not copies; each keeps its start code. */
export function splitUnits<B extends ArrayBufferLike>(
  data: Uint8Array<B>,
): Uint8Array<B>[] {
  const units: Uint8Array<B>[] = [];
  let start = -1;
  for (let one = data.indexOf(1, 2); one > 0; one = data.indexOf(1, one + 1)) {
    if (data[one - 1] || data[one - 2]) continue;
    const at = one > 2 && !data[one - 3] ? one - 3 : one - 2;
    if (start >= 0) units.push(data.subarray(start, at));
    start = at;
  }
  if (start >= 0) units.push(data.subarray(start));
  return units;
}

const headerAt = (unit: Uint8Array) => (unit[2] ? 3 : 4);
export const unitType = (unit: Uint8Array) => unit[headerAt(unit)] & 31;

/** The codec's name for the browser, from the stream's own description (its SPS). */
export function codecOf(sps: Uint8Array): string {
  const at = headerAt(sps) + 1;
  const level = [...sps.subarray(at, at + 3)];
  if (level.length < 3) return BASELINE;
  const hex = level.map(v => v.toString(16).padStart(2, '0')).join('');
  return `avc1.${hex.toUpperCase()}`;
}

export const sameBytes = (a: Uint8Array | null, b: Uint8Array) =>
  a?.length === b.length && a.every((v, i) => v === b[i]);

export function join(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
