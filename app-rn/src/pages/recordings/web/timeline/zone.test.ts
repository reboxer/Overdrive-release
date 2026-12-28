import { addDays, HOUR, spanText, Zone } from './zone';

const madrid = new Zone('Europe/Madrid', 60);

test('days across months and leap years', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
});

test("a time is read in the car's zone", () => {
  const at = Date.UTC(2026, 11, 26, 23, 30);
  expect(madrid.dayKey(at)).toBe('2026-12-27');
  expect(madrid.toEpoch(2026, 12, 27, 0, 30)).toBe(at);
});

test('the day the clocks change is 23 or 25 hours long', () => {
  const hours = (key: string) => {
    const { from, to } = madrid.dayRange(key);
    return (to - from) / HOUR;
  };
  expect(hours('2026-03-29')).toBe(23);
  expect(hours('2026-10-25')).toBe(25);
  expect(hours('2026-10-26')).toBe(24);
});

test('a zone the browser does not know keeps its offset', () => {
  const odd = new Zone('Nowhere/Nothing', 330);
  expect(odd.known).toBeUndefined();
  expect(odd.dayKey(Date.UTC(2026, 0, 1, 18, 30))).toBe('2026-01-02');
  expect(odd.toEpoch(2026, 1, 2)).toBe(Date.UTC(2026, 0, 1, 18, 30));
});

test('the days a stretch touches; its end is not part of it', () => {
  const { from, to } = madrid.dayRange('2026-10-25');
  expect(madrid.daysIn(from, to)).toEqual(['2026-10-25']);
  expect(madrid.daysIn(from, to + 1)).toEqual(['2026-10-25', '2026-10-26']);
});

test('lengths', () => {
  expect(spanText(0)).toBe('1 s');
  expect(spanText(59_400)).toBe('59 s');
  expect(spanText(59_600)).toBe('1 min');
  expect(spanText(HOUR * 2)).toBe('2 h 0 min');
});
