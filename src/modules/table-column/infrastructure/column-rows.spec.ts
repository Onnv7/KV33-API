import type { EntityManager } from 'typeorm';
import type { ColumnTable, TableColumn } from '../domain/table-column';
import { hasSameValue } from './column-rows';

const column = { id: 'c', type: 'TEXT' } as TableColumn;

it.each<[ColumnTable, string]>([
  ['report', 'custom_values'],
  ['schedule', 'schedule_values'],
])('reads %s values from %s', async (table, stored) => {
  const query = jest.fn().mockResolvedValue([]);
  await hasSameValue(
    { query } as unknown as EntityManager,
    table,
    column,
    'a',
    null,
  );
  expect(query).toHaveBeenCalledWith(
    expect.stringContaining(`JSON_EXTRACT(${stored}, ?)`),
    ['$."c"', 'a', null],
  );
});
