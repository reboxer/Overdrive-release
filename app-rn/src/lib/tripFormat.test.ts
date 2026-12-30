import type { Trip } from '@api/endpoints/trip';
import {
  costSplit,
  dist,
  duration,
  isPartial,
  isRecovered,
  rateText,
  signedEnergy,
  summaryTiles,
  tripCost,
  unitsFrom,
} from './tripFormat';

const trip = (t: Partial<Trip>) => t as Trip;
const km = unitsFrom({ electricityRate: 0.2, currency: '€', nominalKwh: 80 });
const mi = unitsFrom({ ...km, distanceUnit: 'mi' });

test('distances follow the unit', () => {
  expect(dist(100, km)).toBe('100 km');
  expect(dist(100, mi)).toBe('62 mi');
  expect(dist(12.34, km, 1)).toBe('12.3 km');
});

test('a rate keeps its own decimals, two at least', () => {
  expect(rateText(0.165, '€')).toBe('€0.165');
  expect(rateText(0.2, '€')).toBe('€0.20');
});

test('durations', () => {
  expect(duration(0)).toBe('--');
  expect(duration(59 * 60)).toBe('59 min');
  expect(duration(3660)).toBe('1h 1m');
});

describe('what a trip cost', () => {
  test('the stored cost comes first', () =>
    expect(tripCost(trip({ tripCost: 3, energyUsedKwh: 50 }), km)).toBe(
      '€3.00',
    ));
  test('then the energy', () =>
    expect(tripCost(trip({ energyUsedKwh: 10 }), km)).toBe('€2.00'));
  test('then a guess from the battery level', () =>
    expect(tripCost(trip({ socStart: 60, socEnd: 50 }), km)).toBe('~€1.60'));
  test('else nothing', () => {
    expect(tripCost(trip({ socStart: 50, socEnd: 60 }), km)).toBe('');
    expect(tripCost(trip({ energyUsedKwh: 10 }), { ...km, rate: 0 })).toBe('');
  });
  test('petrol and electricity apart', () => {
    expect(costSplit(trip({ fuelCost: 5, electricCost: 1 }), km)).toEqual({
      electric: '€1.00',
      petrol: '€5.00',
    });
    expect(costSplit(trip({ fuelCost: 5, litresUsed: 3 }), km)?.litres).toBe(
      '3.00 L',
    );
    expect(costSplit(trip({}), km)).toBeNull();
  });
});

test('energy is negative when the battery ended fuller', () => {
  expect(signedEnergy(trip({ kwhStart: 40, kwhEnd: 42 }), km)).toBe(-2);
  expect(signedEnergy(trip({ socStart: 50, socEnd: 55 }), km)).toBeCloseTo(-4);
  // One percent may only be rounding.
  expect(signedEnergy(trip({ socStart: 50, socEnd: 51 }), km)).toBe(0);
});

test('recovered and partial trips', () => {
  expect(isRecovered(trip({}))).toBe(true);
  expect(isRecovered(trip({ telemetryFilePath: 'imported://x' }))).toBe(false);
  expect(isRecovered(trip({ energyUsedKwh: 1 }))).toBe(false);
  expect(isPartial(trip({ socStart: 50 }))).toBe(true);
  expect(isPartial(trip({ socStart: 50, socEnd: 40 }))).toBe(false);
});

test('the summary', () => {
  const values = (u: typeof km) =>
    Object.fromEntries(
      summaryTiles(
        {
          tripCount: 4,
          totalDistanceKm: 100,
          totalEnergyKwh: 16,
          totalDurationSeconds: 5400,
        } as Parameters<typeof summaryTiles>[0],
        u,
      ).map(t => [t.key, t.value]),
    );
  expect(values(km)).toMatchObject({
    trips: '4',
    hours: '1.5',
    consumption: '16.0',
    efficiency: '6.3',
    cost: '€3.2',
  });
  expect(values(mi)).toMatchObject({ consumption: '25.7', efficiency: '3.9' });
  // Trips without an energy figure don't lower the average.
  const known = summaryTiles(
    {
      totalDistanceKm: 100,
      totalEnergyKwh: 16,
      consumptionKm: 80,
      consumptionKwh: 16,
    },
    km,
  );
  expect(known.find(t => t.key === 'consumption')?.value).toBe('20.0');
  expect(summaryTiles(null, km).every(t => t.value === '--')).toBe(true);
});
