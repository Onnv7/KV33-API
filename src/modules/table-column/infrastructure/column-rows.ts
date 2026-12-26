import type { EntityManager } from 'typeorm';
import type {
  ColumnConflicts,
  ColumnTable,
  CustomValue,
  TableColumn,
} from '../domain/table-column';

export const dataTables = {
  facility: 'facility',
  report: 'inspection',
  penalty: 'penalty',
} satisfies Record<ColumnTable, string>;

const keptRows = {
  facility: 'is_deleted = 0',
  report: 'TRUE',
  penalty: 'TRUE',
} satisfies Record<ColumnTable, string>;

export function columnPath({ id }: TableColumn) {
  return `$.${JSON.stringify(id)}`;
}

function comparable(column: TableColumn, value: string) {
  return column.type === 'PHONE'
    ? `REGEXP_REPLACE(${value}, '[ .-]', '')`
    : `LOWER(${value})`;
}

export async function hasSameValue(
  manager: EntityManager,
  table: ColumnTable,
  column: TableColumn,
  value: CustomValue,
  rowId: string | null,
) {
  const stored = comparable(
    column,
    'JSON_UNQUOTE(JSON_EXTRACT(custom_values, ?))',
  );
  const rows = await manager.query<unknown[]>(
    `SELECT id FROM \`${dataTables[table]}\` WHERE ${keptRows[table]} AND ${stored} = ${comparable(column, 'CONVERT(? USING utf8mb4)')} COLLATE utf8mb4_bin AND NOT (id <=> ?) LIMIT 1`,
    [columnPath(column), String(value), rowId],
  );
  return rows.length > 0;
}

export async function columnConflicts(
  manager: EntityManager,
  table: ColumnTable,
  column: TableColumn,
): Promise<ColumnConflicts> {
  const path = columnPath(column);
  const { unique, min, max, maxLength } = column.rules;
  const source = `FROM \`${dataTables[table]}\` WHERE ${keptRows[table]} AND JSON_CONTAINS_PATH(custom_values, 'one', ?) = 1`;
  const text = 'JSON_UNQUOTE(JSON_EXTRACT(custom_values, ?))';

  const duplicates = unique
    ? await manager.query<{ value: string }[]>(
        `SELECT MIN(value) AS value FROM (SELECT ${text} AS value ${source}) AS filled GROUP BY ${comparable(column, 'value')} HAVING COUNT(*) > 1 LIMIT 5`,
        [path, path],
      )
    : [];

  const limits = [
    { check: 'JSON_EXTRACT(custom_values, ?) < ?', bound: min },
    { check: 'JSON_EXTRACT(custom_values, ?) > ?', bound: max },
    { check: `CHAR_LENGTH(${text}) > ?`, bound: maxLength },
  ].filter(({ bound }) => bound !== undefined);
  if (!limits.length) {
    return { duplicates: duplicates.map(({ value }) => value), outOfRange: 0 };
  }
  const [{ total }] = await manager.query<{ total: string | number }[]>(
    `SELECT COUNT(*) AS total ${source} AND (${limits.map(({ check }) => check).join(' OR ')})`,
    [path, ...limits.flatMap(({ bound }) => [path, bound])],
  );
  return {
    duplicates: duplicates.map(({ value }) => value),
    outOfRange: Number(total),
  };
}
