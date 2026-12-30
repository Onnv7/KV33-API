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
  outreach: 'outreach',
  figures: 'daily_figures',
  schedule: 'inspection',
} satisfies Record<ColumnTable, string>;

const keptRows = {
  facility: 'is_deleted = 0',
  report: 'TRUE',
  penalty: 'TRUE',
  outreach: 'TRUE',
  figures: 'TRUE',
  schedule: 'TRUE',
} satisfies Record<ColumnTable, string>;

export const valueColumns = {
  facility: 'custom_values',
  report: 'custom_values',
  penalty: 'custom_values',
  outreach: 'custom_values',
  figures: 'custom_values',
  schedule: 'schedule_values',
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
    `JSON_UNQUOTE(JSON_EXTRACT(${valueColumns[table]}, ?))`,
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
  if (column.builtin) {
    const field = column.fields[0];
    if (
      table === 'outreach' &&
      field?.key === 'organisationName' &&
      field.maxLength !== null
    ) {
      const [{ total }] = await manager.query<{ total: string | number }[]>(
        'SELECT COUNT(*) AS total FROM outreach WHERE facility_id IS NULL AND CHAR_LENGTH(TRIM(organisation_name)) > ?',
        [field.maxLength],
      );
      return { duplicates: [], outOfRange: Number(total) };
    }
    const paths: Record<string, string> = {
      name: 'f.name',
      pc07RecordCode: 'f.pc07_record_code',
      commandCenterCode: 'c.code',
      streetName: 'f.street_name',
      neighborhood: 'f.neighborhood',
    };
    const path = paths[field?.key];
    if (table !== 'facility' || !path || field.maxLength === null) {
      return { duplicates: [], outOfRange: 0 };
    }
    const [{ total }] = await manager.query<{ total: string | number }[]>(
      `SELECT COUNT(*) AS total FROM facility f LEFT JOIN command_center c ON c.id = f.command_center_id WHERE f.is_deleted = 0 AND CHAR_LENGTH(TRIM(${path})) > ?`,
      [field.maxLength],
    );
    return { duplicates: [], outOfRange: Number(total) };
  }
  const path = columnPath(column);
  const stored = valueColumns[table];
  const { unique, min, max, maxLength } = column.rules;
  const source = `FROM \`${dataTables[table]}\` WHERE ${keptRows[table]} AND JSON_CONTAINS_PATH(${stored}, 'one', ?) = 1`;
  const text = `JSON_UNQUOTE(JSON_EXTRACT(${stored}, ?))`;

  const duplicates = unique
    ? await manager.query<{ value: string }[]>(
        `SELECT MIN(value) AS value FROM (SELECT ${text} AS value ${source}) AS filled GROUP BY ${comparable(column, 'value')} HAVING COUNT(*) > 1 LIMIT 5`,
        [path, path],
      )
    : [];

  const limits = [
    { check: `JSON_EXTRACT(${stored}, ?) < ?`, bound: min },
    { check: `JSON_EXTRACT(${stored}, ?) > ?`, bound: max },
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
