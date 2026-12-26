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
    label: 'Cột kiểm tra',
    type,
    required: false,
    options: [],
    hidden: false,
    locked: false,
    ...overrides,
  };
}

const options = [
  { id: 'visible', label: 'Đang dùng', hidden: false },
  { id: 'hidden', label: 'Đã ẩn', hidden: true },
];

describe('mergeCustomValues', () => {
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
    ['DATE', '2025-02-29'],
    ['DATE', '2024-04-31'],
    ['DATE', '2024-1-01'],
    ['BOOLEAN', 'false'],
    ['SELECT', 'missing'],
    ['MULTI_SELECT', ['visible', 'visible']],
    ['MULTI_SELECT', 'visible'],
  ])('rejects invalid %s values', (type, value) => {
    expect(() =>
      mergeCustomValues([column(type, { options })], null, { column: value }),
    ).toThrow(new TableColumnError('invalid-value', 'Cột kiểm tra'));
  });

  it('accepts a hidden select option only when already stored', () => {
    const columns = [column('SELECT', { options })];
    expect(mergeCustomValues(columns, null, { column: 'visible' })).toEqual({
      column: 'visible',
    });
    expect(
      mergeCustomValues(columns, { column: 'hidden' }, { column: 'hidden' }),
    ).toEqual({ column: 'hidden' });
    expect(() =>
      mergeCustomValues(columns, null, { column: 'hidden' }),
    ).toThrow('invalid-value');
  });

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
