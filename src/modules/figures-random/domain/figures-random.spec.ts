import {
  enabledRanges,
  fillRow,
  validateSettings,
  type RandomColumn,
} from './figures-random';

const column = (change: Partial<RandomColumn> = {}): RandomColumn => ({
  columnId: 'visits',
  label: 'Số lượt',
  group: null,
  type: 'INTEGER',
  ruleMin: 0,
  ruleMax: 100,
  enabled: true,
  min: 2,
  max: 5,
  ...change,
});

const input = (change: object = {}, columnChange: object = {}) => ({
  columns: [
    { columnId: 'visits', enabled: true, min: 1, max: 5, ...columnChange },
  ],
  ...change,
});

describe('validateSettings', () => {
  it('accepts valid column settings', () => {
    expect(validateSettings(input(), [column()])).toEqual({
      columns: [{ columnId: 'visits', enabled: true, min: 1, max: 5 }],
    });
  });

  it('accepts a disabled column without bounds', () => {
    const value = validateSettings(
      input({}, { enabled: false, min: null, max: null }),
      [column()],
    );
    expect(value.columns).toEqual([
      { columnId: 'visits', enabled: false, min: null, max: null },
    ]);
  });

  it.each([
    ['fraction', input({}, { min: 1.5 }), 'số nguyên'],
    ['text bound', input({}, { max: '5' }), 'số nguyên'],
    ['min above max', input({}, { min: 6 }), 'lớn hơn Max'],
    ['below rule', input({}, { min: -1 }), 'nhỏ hơn 0'],
    ['above rule', input({}, { max: 101 }), 'lớn hơn 100'],
    ['enabled without bounds', input({}, { min: null }), 'khi bật'],
    ['unknown column', input({}, { columnId: 'x' }), 'không tồn tại'],
    ['shape', {}, 'không hợp lệ'],
  ])('rejects %s', (_name, value, message) => {
    expect(() => validateSettings(value, [column()])).toThrow(message);
  });
});

describe('fillRow', () => {
  const ranges = [{ columnId: 'visits', min: 2, max: 5 }];

  it('stays inside the range at both ends', () => {
    expect(fillRow(null, ranges, () => 0).values.visits).toBe(2);
    expect(fillRow(null, ranges, () => 0.999999).values.visits).toBe(5);
  });

  it.each([undefined, null, ''])('fills an empty value %p', (value) => {
    const current = value === undefined ? {} : { visits: value };
    expect(fillRow(current, ranges, () => 0).generated).toEqual(['visits']);
  });

  it.each([0, 9, false, 'x'])('never overwrites %p', (value) => {
    expect(fillRow({ visits: value }, ranges, () => 0)).toEqual({
      values: { visits: value },
      generated: [],
    });
  });

  it('narrows ranges to the current column rules', () => {
    expect(
      enabledRanges([
        column({ ruleMax: 3 }),
        column({ columnId: 'off', enabled: false }),
        column({ columnId: 'outside', ruleMin: 50 }),
      ]),
    ).toEqual([{ columnId: 'visits', min: 2, max: 3 }]);
  });
});
