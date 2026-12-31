import type { ChargingSession, Tariff } from '@api/endpoints/charging';
import '@i18n/index';
import { lineOf, monthFigures, monthPeriod, splitOf, sumOf } from './figures';

const charge = (more: Partial<ChargingSession>): ChargingSession => ({
  id: 1,
  startTime: 0,
  energyAdded: 10,
  energySource: 'metered_counter',
  startSoc: 20,
  endSoc: 40,
  cost: 2,
  lat: 40,
  lng: -3,
  ...more,
});
const place = (id: string, lat: number): Tariff => ({
  id,
  label: id,
  lat,
  lng: -3,
  radiusM: 50,
  acRate: 0.2,
  dcRate: 0,
});
const units = {
  mi: false,
  rate: 0,
  currency: '€',
  nominalKwh: 0,
  gal: false,
};

test('a month ends where the next one starts', () => {
  const { from, to } = monthPeriod(new Date(2026, 11, 1).getTime());
  expect(from).toBe(new Date(2026, 11, 1).getTime());
  expect(to + 1).toBe(new Date(2027, 0, 1).getTime());
});

test('each figure has the marks of its own charges only', () => {
  const sum = sumOf(
    [
      charge({}),
      charge({ energyIncomplete: true, cost: null }),
      charge({ powerDataQuality: 'poisoned', cost: 1 }),
      charge({ energyAdded: 0, endSoc: 20, cost: null }),
    ],
    '€',
  );
  expect(sum).toMatchObject({ count: 3, priced: 2, kwh: 20, unreadable: true });
  const { cost, average, energy } = monthFigures(sum);
  expect(cost).toEqual({ value: '€3.00', label: '2 of 3 charges priced' });
  expect(average?.value).toBe('€0.20');
  expect(energy).toMatchObject({ value: 'at least 20', label: '3 charges' });
});

test('two currencies are not added up', () => {
  const sum = sumOf([charge({}), charge({ currency: '$', cost: 5 })], '€');
  const { cost, average } = monthFigures(sum);
  expect(cost?.value).toBe('$5.00\n€2.00');
  expect(average).toBeUndefined();
});

test('the money is split only between two places or more', () => {
  const home = charge({});
  const away = charge({ lat: 41, cost: 7 });
  expect(splitOf([home], [place('Home', 40)], '€')).toEqual([]);
  expect(
    splitOf([home, away], [place('Home', 40)], '€').map(p => [p.name, p.cost]),
  ).toEqual([
    ['Home', '€2.00'],
    ['Other', '€7.00'],
  ]);
});

test('a plug that added nothing, and a free charge', () => {
  const none = charge({ energyAdded: 0, endSoc: 20, cost: null });
  expect(lineOf(none, [], units)).toMatchObject({ cost: '', priced: false });
  expect(lineOf(charge({ cost: 0 }), [], units).cost).toBe('Free');
  expect(lineOf(charge({ cost: null }), [], units).cost).toBe('No price');
});
