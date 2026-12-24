import { resolveInspectedOn } from './inspection-schedule';

describe('resolveInspectedOn', () => {
  const today = '2026-12-25';

  it.each([
    [
      'a late report keeps the scheduled day',
      undefined,
      '2026-12-24',
      '2026-12-24',
    ],
    [
      'the officer can give the actual day',
      '2026-12-23',
      '2026-12-24',
      '2026-12-23',
    ],
    ['a report made today is accepted', undefined, today, today],
    ['an unscheduled visit defaults to today', undefined, null, today],
    ['a future schedule cannot be reported', undefined, '2026-12-26', null],
    ['a future visit cannot be reported', '2026-12-26', '2026-12-24', null],
  ])('%s', (_name, requested, scheduled, expected) => {
    expect(resolveInspectedOn(requested, scheduled, today)).toBe(expected);
  });
});
