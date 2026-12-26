import type { EntityManager } from 'typeorm';
import { TableColumnEntity } from '../../../database/entities/table-column.entity';
import { mergeCustomValues } from '../domain/merge-custom-values';
import type {
  ColumnTable,
  CustomValueChanges,
  CustomValues,
  TableColumn,
} from '../domain/table-column';
import { columnRows, lockTableColumns } from './table-column-lock';

export function customColumn(row: TableColumnEntity): TableColumn {
  return {
    id: row.id,
    builtin: false,
    label: row.label,
    type: row.type,
    required: row.required,
    options: row.options ?? [],
    hidden: row.hidden,
    locked: false,
  };
}

export async function applyCustomValues(
  manager: EntityManager,
  table: ColumnTable,
  current: CustomValues | null,
  changes: CustomValueChanges | undefined,
): Promise<CustomValues | null> {
  if (changes === undefined) return current;

  await lockTableColumns(manager, 'pessimistic_read');
  const rows = await columnRows(manager, table)
    .andWhere('column.builtinKey IS NULL')
    .setLock('pessimistic_read')
    .getMany();

  return mergeCustomValues(rows.map(customColumn), current, changes);
}
