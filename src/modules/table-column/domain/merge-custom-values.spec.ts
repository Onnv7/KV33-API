import { mergeCustomValues } from './merge-custom-values';
import {
  type CustomValue,
  type CustomValueChanges,
  type TableColumn,
  TableColumnError,
} from './table-column';

function column(
  type: TableColumn['type'],
  overrides: Partial<TableColumn> = {},
): TableColumn {
  return {
    id: 'column',
    builtin: false,
    sourceKey: null,
    color: null,
    groupId: null,
    linkedRole: null,
    role: null,
    label: 'Cột kiểm tra',
    type,
    required: false,
    rules: {},
    options: [],
    hidden: false,
    locked: false,
    fields: [],
    ...overrides,
  };
}

const options = [
  { id: 'visible', label: 'Đang dùng', hidden: false },
  { id: 'hidden', label: 'Đã ẩn', hidden: true },
];

describe('mergeCustomValues', () => {
  it.each([
    ['INTEGER', { min: 1, max: 5 }, 0, false],
    ['INTEGER', { min: 1, max: 5 }, 1, true],
    ['INTEGER', { min: 1, max: 5 }, 5, true],
    ['PERCENT', { max: 50 }, 50.5, false],
    ['TEXT', { maxLength: 3 }, 'ạbc', true],
    ['TEXT', { maxLength: 3 }, 'abcd', false],
  ] as const)('applies limits %s %j to %j', (type, rules, value, allowed) => {
    const limited = column(type, { rules });
    const merge = () =>
      mergeCustomValues([limited], null, { [limited.id]: value });
    if (allowed) expect(merge()).toEqual({ [limited.id]: value });
    else expect(merge).toThrow(TableColumnError);
  });

  it('returns the original object when changes are undefined', () => {
    const current = { other: 'saved' };
    expect(
      mergeCustomValues(
        [column('TEXT', { required: true })],
        current,
        undefined,
      ),
    ).toBe(current);
  });

  it('applies a partial patch without modifying the input and ignores hidden changes', () => {
    const columns = [
      column('TEXT'),
      column('TEXT', { id: 'hidden', hidden: true, required: true }),
    ];
    const current = { column: 'old', hidden: 'saved' };
    expect(
      mergeCustomValues(columns, current, { column: '  new  ', hidden: null }),
    ).toEqual({
      column: 'new',
      hidden: 'saved',
    });
    expect(current).toEqual({ column: 'old', hidden: 'saved' });
  });

  it.each([{ value: null }, { value: '   ' }, { value: [] }])(
    'removes the key for $value',
    ({ value }) => {
      expect(
        mergeCustomValues(
          [column('TEXT')],
          { column: 'saved' },
          { column: value },
        ),
      ).toBeNull();
    },
  );

  it('validates every visible required column, with false and zero counting as values', () => {
    const columns = [
      column('NUMBER', { required: true }),
      column('BOOLEAN', { id: 'boolean', required: true }),
    ];
    expect(
      mergeCustomValues(columns, { boolean: false }, { column: 0 }),
    ).toEqual({ column: 0, boolean: false });
    expect(() => mergeCustomValues(columns, { boolean: false }, {})).toThrow(
      new TableColumnError('required-value', 'Cột kiểm tra'),
    );
    expect(() =>
      mergeCustomValues(
        columns,
        { column: 0, boolean: false },
        { column: null },
      ),
    ).toThrow('required-value');
  });

  it.each<[TableColumn['type'], CustomValue]>([
    ['TEXT', 'a'.repeat(255)],
    ['LONG_TEXT', `  ${'a'.repeat(1996)}  `],
    ['NUMBER', -1e15],
    ['PHONE', '0912 345 678'],
    ['EMAIL', 'ten@coquan.gov.vn'],
    ['URL', 'https://example.vn/a?b=1'],
    ['LOCATION', '10.776900,106.700900'],
    ['LOCATION', '-90,180'],
    ['LOCATION', '0,0'],
    ['INTEGER', -3],
    ['MONEY', 2_000_000],
    ['PERCENT', 12.5],
    ['TIME', '23:59'],
    ['DATETIME', '2024-02-29T08:30'],
    ['DATE', '2024-02-29'],
    ['BOOLEAN', false],
  ])('accepts valid %s values', (type, value) => {
    expect(mergeCustomValues([column(type)], null, { column: value })).toEqual({
      column: value,
    });
  });

  it.each<[TableColumn['type'], CustomValue]>([
    ['TEXT', 'a'.repeat(256)],
    ['LONG_TEXT', 'a'.repeat(2001)],
    ['NUMBER', NaN],
    ['NUMBER', Infinity],
    ['NUMBER', 1e15 + 1],
    ['NUMBER', '123'],
    ['PHONE', '12ab'],
    ['EMAIL', 'ten@coquan'],
    ['URL', 'javascript:alert(1)'],
    ['URL', 'example.vn'],
    ['LOCATION', '90.000001,0'],
    ['LOCATION', '0,180.5'],
    ['LOCATION', '10.7769, 106.7009'],
    ['LOCATION', '10.1234567,106'],
    ['LOCATION', 'abc'],
    ['LOCATION', 10.7],
    ['INTEGER', 1.5],
    ['MONEY', -1],
    ['MONEY', 1.5],
    ['PERCENT', 100.1],
    ['TIME', '24:00'],
    ['DATETIME', '2025-02-29T08:30'],
    ['DATETIME', '2025-02-28 08:30'],
    ['MULTI_DROPLIST', ['missing']],
    ['DATE', '2025-02-29'],
    ['DATE', '2024-04-31'],
    ['DATE', '2024-1-01'],
    ['BOOLEAN', 'false'],
    ['SELECT', 'missing'],
    ['ENUM', 'missing'],
    ['ENUM', ['visible']],
    ['MULTI_SELECT', ['visible', 'visible']],
    ['MULTI_SELECT', 'visible'],
  ])('rejects invalid %s values', (type, value) => {
    expect(() =>
      mergeCustomValues([column(type, { options })], null, { column: value }),
    ).toThrow(new TableColumnError('invalid-value', 'Cột kiểm tra'));
  });

  it.each(['SELECT', 'ENUM'] as const)(
    'accepts a hidden %s option only when already stored',
    (type) => {
      const columns = [column(type, { options })];
      expect(mergeCustomValues(columns, null, { column: 'visible' })).toEqual({
        column: 'visible',
      });
      expect(
        mergeCustomValues(columns, { column: 'hidden' }, { column: 'hidden' }),
      ).toEqual({ column: 'hidden' });
      expect(() =>
        mergeCustomValues(columns, null, { column: 'hidden' }),
      ).toThrow('invalid-value');
    },
  );

  it('permits retaining hidden multi-select options alongside visible ones', () => {
    const columns = [column('MULTI_SELECT', { options })];
    const changes = { column: ['hidden', 'visible'] };
    expect(mergeCustomValues(columns, { column: ['hidden'] }, changes)).toEqual(
      changes,
    );
    expect(() =>
      mergeCustomValues(columns, { column: ['visible'] }, changes),
    ).toThrow('invalid-value');
  });

  it.each(['unknown', '__proto__', 'constructor', 'prototype'])(
    'rejects %s as a patch key',
    (id) => {
      expect(() =>
        mergeCustomValues([column('TEXT')], null, { [id]: 'value' }),
      ).toThrow('invalid');
    },
  );

  it('rejects built-in keys and a patch with an altered prototype', () => {
    expect(() =>
      mergeCustomValues([column(null, { builtin: true })], null, {
        column: null,
      }),
    ).toThrow('invalid');
    const changes = Object.create({
      column: 'inherited',
    }) as CustomValueChanges;
    expect(() => mergeCustomValues([column('TEXT')], null, changes)).toThrow(
      'invalid',
    );
  });
});

it('ignores values supplied for source columns', () => {
  const source = column('TEXT', {
    id: 'source',
    sourceKey: 'ward',
    required: true,
  });
  expect(mergeCustomValues([source], null, { source: 'ignored' })).toBeNull();
});
