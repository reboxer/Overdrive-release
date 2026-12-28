import type { BudgetVolume } from '@api/endpoints/externalStorage';
import { budgetMessage, formatSize } from './storageFormat';

const volume = (v: Partial<BudgetVolume>) =>
  ({
    storageType: 'INTERNAL',
    capacityKnown: true,
    measurable: true,
    usableMb: 100_000,
    reachableMb: 100_000,
    configuredMb: 60_000,
    measuredConfiguredMb: 60_000,
    categories: ['recordings', 'trips'],
    categoryLimitsMb: [50_000, 10_000],
    measuredCategories: ['recordings', 'trips'],
    ...v,
  } as BudgetVolume);
const internal = volume({});
const card = volume({
  storageType: 'SD_CARD',
  usableMb: 30_000,
  reachableMb: 30_000,
  configuredMb: 0,
  measuredConfiguredMb: 0,
  categories: [],
  categoryLimitsMb: [],
  measuredCategories: [],
});

test('sizes', () => {
  expect(formatSize(999)).toBe('999 B');
  expect(formatSize(1_500_000)).toBe('1.5 MB');
});

describe('the storage limit advice', () => {
  const advice = (
    mb: number,
    to: string | null = null,
    volumes = [internal, card],
  ) => budgetMessage(volumes, 'recordings', mb, to);

  test('is silent while everything fits', () => {
    expect(advice(50_000)).toBeNull();
    expect(advice(90_000)).toBeNull();
  });
  test('counts the limit that is being moved', () => {
    expect(advice(91_000)).toContain('101 GB');
    expect(advice(91_000)).toContain('100 GB');
  });
  test('no limit, no advice', () => expect(advice(0)).toBeNull());
  test('looks at the storage picked, not the one in use', () => {
    expect(advice(50_000, 'SD_CARD')).toContain('50 GB');
    expect(advice(20_000, 'SD_CARD')).toBeNull();
    expect(advice(50_000, 'USB')).toBeNull();
  });
  test('says when the space is taken by something else', () => {
    const full = volume({ reachableMb: 40_000 });
    expect(advice(50_100, null, [full])).toContain('40 GB');
  });
  test('sizes that would read the same get a decimal', () => {
    const near = volume({ usableMb: 60_200, configuredMb: 60_200 });
    expect(advice(50_100, null, [near])).toMatch(/60\.3 GB.*60\.2 GB/);
  });
});
