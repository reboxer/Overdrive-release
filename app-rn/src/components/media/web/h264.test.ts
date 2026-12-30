import {
  BASELINE,
  codecOf,
  join,
  sameBytes,
  splitUnits,
  UNIT,
  unitType,
} from './h264';

const bytes = (...v: number[]) => new Uint8Array(v);
const SPS = bytes(0, 0, 0, 1, 0x67, 0x64, 0x00, 0x28, 0xac);
const PPS = bytes(0, 0, 0, 1, 0x68, 0xee, 0x3c, 0x80);
const KEY = bytes(0, 0, 1, 0x65, 0x88, 0x01, 0x00, 0x01, 0x09);

test('splits a packet at its start codes, long or short', () => {
  const units = splitUnits(join([SPS, PPS, KEY]));
  expect(units).toEqual([SPS, PPS, KEY]);
  expect(units.map(unitType)).toEqual([UNIT.sps, UNIT.pps, UNIT.keyPicture]);
});

test('a packet without a start code holds nothing', () => {
  expect(splitUnits(bytes(1, 1, 5, 1, 0, 1))).toEqual([]);
  expect(splitUnits(bytes())).toEqual([]);
});

test('names the codec from the SPS', () => {
  expect(codecOf(SPS)).toBe('avc1.640028');
  expect(codecOf(bytes(0, 0, 1, 0x67, 0x42, 0xc0, 0x1f))).toBe(BASELINE);
  expect(codecOf(bytes(0, 0, 0, 1, 0x67))).toBe(BASELINE);
});

test('compares bytes', () => {
  expect(sameBytes(SPS, SPS.slice())).toBe(true);
  expect(sameBytes(null, SPS)).toBe(false);
  expect(sameBytes(PPS, SPS)).toBe(false);
});
