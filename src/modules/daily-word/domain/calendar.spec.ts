import { automaticReportDay, isExpired, isReportDate } from './calendar';

it('runs at or after the set time in Vietnam once per day', () => {
  expect(
    automaticReportDay(new Date('2026-12-27T23:29:59Z'), '06:30', null),
  ).toBeNull();
  expect(
    automaticReportDay(new Date('2026-12-27T23:30:00Z'), '06:30', null),
  ).toBe('2026-12-28');
  expect(
    automaticReportDay(new Date('2026-12-28T01:00:00Z'), '06:30', '2026-12-27'),
  ).toBe('2026-12-28');
  expect(
    automaticReportDay(new Date('2026-12-28T01:00:00Z'), '06:30', '2026-12-28'),
  ).toBeNull();
  expect(
    automaticReportDay(new Date('2026-12-28T01:00:00Z'), null, null),
  ).toBeNull();
});

it('expires files by their creation day at Vietnam midnight', () => {
  expect(isExpired(new Date('2026-12-27T16:59:59.999Z'), '2026-12-28')).toBe(
    true,
  );
  expect(isExpired(new Date('2026-12-27T17:00:00Z'), '2026-12-28')).toBe(false);
  expect(isExpired(new Date('2026-12-28T17:00:00Z'), '2026-12-28')).toBe(false);
});

it('rejects dates that roll into the next month', () => {
  expect(isReportDate('2026-02-29')).toBe(false);
  expect(isReportDate('2028-02-29')).toBe(true);
});
