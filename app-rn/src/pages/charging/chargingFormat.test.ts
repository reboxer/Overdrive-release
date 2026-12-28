import type {
  ChargingSession,
  ChargingSummary,
  LiveCharge,
} from '@api/endpoints/charging';
import { unitsFrom } from '@lib/tripFormat';
import {
  averagePower,
  energyText,
  kindOf,
  liveRate,
  liveTile,
  minutesText,
  periodTotals,
  socSpan,
  socText,
  totalsOf,
  totalsText,
} from './chargingFormat';

const charge = (s: Partial<ChargingSession>) => s as ChargingSession;
const live = (l: Partial<LiveCharge>) => l as LiveCharge;
const units = unitsFrom({ currency: '€' });

test.each([
  [{ isDc: true, peakPower: 5 }, 'dc'],
  [{ isDc: false, peakPower: 11 }, 'fast'],
  [{ isDc: false, peakPower: 3 }, 'slow'],
  [{ peakPower: 60 }, 'dc'],
  [{ peakPower: 7.2 }, 'fast'],
  [{ peakPower: 2 }, 'slow'],
  [{}, 'unk'],
  [{ gunState: 1, isDc: true }, 'unk'],
  // A bad power reading doesn't count.
  [{ isDc: false, peakPower: 50, powerDataQuality: 'poisoned' }, 'slow'],
])('%j is a %s charge', (s, kind) =>
  expect(kindOf(charge(s as Partial<ChargingSession>))).toBe(kind),
);

test('only the metered counter gives an exact energy', () => {
  const energyAdded = 12;
  expect(energyText(charge({ energyAdded }))).toBe('~12.0 kWh');
  const metered = { energyAdded, energySource: 'metered_counter' };
  expect(energyText(charge(metered))).toBe('+12.0 kWh');
  expect(energyText(charge({ ...metered, energyIncomplete: true }))).toBe(
    '~12.0 kWh',
  );
  expect(energyText(charge({}))).toBe('--');
});

test('times and levels', () => {
  expect(minutesText(null)).toBe('--');
  expect(minutesText(45)).toBe('45 min');
  expect(minutesText(185)).toBe('3h 5m');
  expect(socText(20, 64)).toBe('20% → 64%');
  expect(socText(null, 64)).toBe('-- → 64%');
  expect(socText(null, 101)).toBeNull();
  expect(socSpan(charge({ startSoc: 20, endSoc: 64 }))).toEqual({
    from: 20,
    to: 64,
  });
  expect(socSpan(charge({ startSoc: 20 }))).toEqual({ from: 0, to: 20 });
});

test('the price: the car first, then DC, then the usual one', () => {
  const config = { electricityRate: 0.2, dcRate: 0.6 };
  expect(liveRate(charge({ electricityRate: 0.1 }), config)).toBe(0.1);
  expect(liveRate(charge({ gunState: 3, peakPower: 50 }), config)).toBe(0.6);
  expect(liveRate(charge({ gunState: 3, peakPower: 5 }), config)).toBe(0.2);
  expect(liveRate(undefined, undefined)).toBe(0);
});

describe('totals', () => {
  const list = [
    charge({ energyAdded: 10, cost: 2, isDc: false, peakPower: 11 }),
    charge({ energyAdded: 40, cost: 20, isDc: true }),
    charge({ inProgress: true, energyAdded: 99, isDc: true }),
  ];

  test('leave out the open charge until it really charges', () =>
    expect(totalsOf(list, undefined)).toMatchObject({
      sessions: 2,
      energy: 50,
      cost: 22,
      dc: 1,
      ac: 1,
    }));

  test('add it with its own energy and price', () =>
    expect(
      totalsOf(list, live({ charging: true, sessionKwh: 5 }), {
        electricityRate: 0.2,
      }),
    ).toMatchObject({ sessions: 3, energy: 55, cost: 23, liveCost: 1, dc: 2 }));

  test("a period starts from the car's own totals", () =>
    expect(
      periodTotals(
        {
          periodSessions: 7,
          periodEnergyKwh: 100,
          live: live({ charging: true, sessionKwh: 5 }),
        } as ChargingSummary,
        undefined,
      ),
    ).toMatchObject({ sessions: 8, energy: 105, approximate: true }));

  test('as text', () => {
    expect(totalsText(totalsOf([], undefined), units)).toEqual({
      sessions: '--',
      energy: '--',
      cost: '--',
      kinds: '0 / 0',
      range: '--',
    });
    expect(totalsText(totalsOf(list, undefined), units).cost).toBe('~€22.00');
  });
});

test('the average power goes by the length of the charges', () => {
  const metered = { energySource: 'metered_counter' };
  const list = [
    charge({ ...metered, energyAdded: 10, durationMinutes: 60 }),
    charge({ ...metered, energyAdded: 50, durationMinutes: 60 }),
  ];
  expect(averagePower(undefined, list)).toEqual({ kw: 30, live: false });
  expect(averagePower(live({ charging: true, powerKw: 7 }), list)).toEqual({
    kw: 7,
    live: true,
  });
});

test('nothing charging, no tile', () => {
  expect(liveTile(undefined, undefined, undefined, units)).toBeNull();
  const tile = liveTile(
    live({ charging: true, socPercent: 42, powerKw: 7, timeToFullMin: 90 }),
    charge({ startSoc: 20, inProgress: true }),
    undefined,
    units,
  );
  expect(tile?.percent).toBe(42);
  expect(tile?.title).toMatch(/^20% → 42% · /);
  expect(tile?.stats.map(s => s[1])).toEqual(['7.0 kW', '1h 30m']);
});
