import type { SelectQueryBuilder } from 'typeorm';
import type { TableColumn } from '../domain/table-column';
import { countColumn } from './column-counts';

const column: TableColumn = {
  id: 'column',
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  role: 'appendix',
  linkedRole: null,
  label: 'Classification',
  type: 'MULTI_DROPLIST',
  required: false,
  hidden: false,
  locked: false,
  fields: [],
  rules: {},
  options: [
    { id: 'unused', label: 'Unused', hidden: false },
    { id: 'hidden-used', label: 'Hidden used', hidden: true },
    { id: 'hidden-unused', label: 'Hidden unused', hidden: true },
    { id: 'used', label: 'Used', hidden: false },
  ],
};

function query(raw: Record<string, string | number>) {
  const builder = {
    clone: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn<unknown, [string, string]>().mockReturnThis(),
    setParameter: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue(raw),
  };
  return { builder, query: builder as unknown as SelectQueryBuilder<object> };
}

it('includes zero options, used hidden options and none in option order', async () => {
  const { builder, query: source } = query({
    choice0: '0',
    choice1: '2',
    choice2: '0',
    choice3: '4',
    emptyCount: '3',
  });
  expect(await countColumn(source, column)).toEqual({
    id: 'column',
    label: 'Classification',
    multiple: true,
    role: 'appendix',
    rows: [
      { id: 'unused', name: 'Unused', count: 0 },
      { id: 'hidden-used', name: 'Hidden used', count: 2 },
      { id: 'used', name: 'Used', count: 4 },
      { id: 'none', name: 'Chưa chọn', count: 3 },
    ],
  });
  expect(builder.clone).toHaveBeenCalledTimes(1);
  for (const [sql] of builder.addSelect.mock.calls) {
    expect(sql).toContain('COUNT(DISTINCT CASE WHEN');
    expect(sql).toContain('facility.id');
  }
  expect(builder.addSelect.mock.calls[0][0]).toContain('JSON_QUOTE(:choice0)');
});

it('returns true and none rows for booleans even in an empty database', async () => {
  const { builder, query: source } = query({});
  const result = await countColumn(source, {
    ...column,
    type: 'BOOLEAN',
    role: null,
    options: [],
  });
  expect(result.multiple).toBe(false);
  expect(result.rows).toEqual([
    { id: 'true', name: 'Có', count: 0 },
    { id: 'none', name: 'Chưa chọn', count: 0 },
  ]);
  expect(builder.addSelect.mock.calls[0][0]).toContain(
    "JSON_EXTRACT('true', '$')",
  );
});
