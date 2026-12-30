import type { EntityManager } from 'typeorm';
import { TableColumnEntity } from '../../../database/entities/table-column.entity';
import { mergeCustomValues } from '../domain/merge-custom-values';
import { TableColumnError, isLockedSource } from '../domain/table-column';
import type {
  ColumnTable,
  CustomValueChanges,
  CustomValues,
  TableColumn,
} from '../domain/table-column';
import { hasSameValue } from './column-rows';
import { columnRows, lockTableColumns } from './table-column-lock';

export function customColumn(row: TableColumnEntity): TableColumn {
  return {
    id: row.id,
    sourceKey: row.sourceKey ?? null,
    builtin: false,
    color: row.color ?? null,
    groupId: row.groupId ?? null,
    role: row.role ?? null,
    linkedRole: null,
    label: row.label,
    type: row.type,
    required: row.required,
    rules: row.rules ?? {},
    options: row.options ?? [],
    hidden: !isLockedSource(row.tableName, row.sourceKey) && row.hidden,
    locked: isLockedSource(row.tableName, row.sourceKey),
    fields: [],
  };
}

export type ValueRules = {
  isOptional: (
    columns: TableColumn[],
    column: TableColumn,
    values: CustomValues,
  ) => boolean;
  finalize: (
    columns: TableColumn[],
    values: CustomValues | null,
  ) => CustomValues | null;
};

export async function applyCustomValues(
  manager: EntityManager,
  table: ColumnTable,
  rowId: string | null,
  current: CustomValues | null,
  changes: CustomValueChanges | undefined,
  prepareChanges?: (
    columns: TableColumn[],
    changes: CustomValueChanges,
  ) => CustomValueChanges,
  valueRules?: ValueRules,
  columnsLocked = false,
): Promise<CustomValues | null> {
  if (changes === undefined) return current;

  if (!columnsLocked) await lockTableColumns(manager, 'pessimistic_write');
  const rows = await columnRows(manager, table)
    .andWhere('column.builtinKey IS NULL')
    .setLock('pessimistic_read')
    .getMany();

  const columns = rows.map(customColumn);
  const values = mergeCustomValues(
    columns,
    current,
    prepareChanges ? prepareChanges(columns, changes) : changes,
    valueRules &&
      ((column, values) => valueRules.isOptional(columns, column, values)),
  );
  const merged = valueRules ? valueRules.finalize(columns, values) : values;
  for (const column of columns) {
    if (column.sourceKey != null) continue;
    const value = merged?.[column.id];
    if (
      column.rules.unique &&
      !column.hidden &&
      value !== undefined &&
      value !== current?.[column.id] &&
      (await hasSameValue(manager, table, column, value, rowId))
    ) {
      throw new TableColumnError('duplicate-value', column.label, [
        String(value),
      ]);
    }
  }
  return merged;
}
