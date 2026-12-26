import type { EntityManager, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import {
  hasOptions,
  type ColumnTable,
  type TableColumn,
  type CustomValues,
} from '../domain/table-column';
import { customColumn } from './apply-custom-values';
import { columnPath } from './column-rows';
import { columnRows } from './table-column-lock';

export type ColumnFacet = { table: ColumnTable; column: TableColumn };
export type ResolvedFilters<T extends { columns?: string[] }> = T & {
  columnFacets: ColumnFacet[];
};

export const aliases = {
  facility: 'facility',
  report: 'i',
  penalty: 'penalty',
} satisfies Record<ColumnTable, string>;

export function isMultiple({ type }: TableColumn) {
  return type === 'MULTI_DROPLIST' || type === 'MULTI_SELECT';
}

export async function withColumnFacets<T extends { columns?: string[] }>(
  manager: EntityManager,
  tables: ColumnTable[],
  filters: T,
): Promise<ResolvedFilters<T>> {
  const columnFacets: ColumnFacet[] = [];
  for (const table of tables) {
    const rows = await columnRows(manager, table)
      .andWhere('column.builtinKey IS NULL')
      .andWhere('column.hidden = 0')
      .orderBy('column.position', 'ASC')
      .getMany();
    for (const row of rows) {
      const column = customColumn(row);
      if (column.type === 'BOOLEAN' || hasOptions(column.type)) {
        columnFacets.push({ table, column });
      }
    }
  }
  return { ...filters, columnFacets };
}

export function columnValue({ table, column }: ColumnFacet) {
  return `JSON_UNQUOTE(JSON_EXTRACT(${aliases[table]}.customValues, '${columnPath(column)}'))`;
}

export function applyColumnFilters<Entity extends ObjectLiteral>(
  query: SelectQueryBuilder<Entity>,
  { columns = [], columnFacets }: ResolvedFilters<{ columns?: string[] }>,
) {
  columns.forEach((filter, index) => {
    const separator = filter.indexOf(':');
    const id = filter.slice(0, separator);
    const value = filter.slice(separator + 1);
    const facet = columnFacets.find(({ column }) => column.id === id);
    if (!facet) {
      query.andWhere('1 = 0');
      return;
    }
    const { table, column } = facet;
    const param = `columnFilter${index}`;
    if (value === 'none') {
      query.andWhere(`${columnValue(facet)} IS NULL`);
    } else if (isMultiple(column)) {
      query.andWhere(
        `JSON_CONTAINS(${aliases[table]}.customValues, JSON_QUOTE(:${param}), '${columnPath(column)}') = 1`,
        { [param]: value },
      );
    } else {
      query.andWhere(`${columnValue(facet)} = :${param}`, { [param]: value });
    }
  });
  return query;
}

export async function visibleColumns(
  manager: EntityManager,
  table: ColumnTable,
) {
  const rows = await columnRows(manager, table)
    .andWhere('column.builtinKey IS NULL')
    .andWhere('column.hidden = 0')
    .orderBy('column.position', 'ASC')
    .addOrderBy('column.id', 'ASC')
    .getMany();
  return rows.map(customColumn);
}

export function visibleValues(
  values: CustomValues | string | null,
  columns: TableColumn[],
): CustomValues | null {
  const stored =
    typeof values === 'string' ? (JSON.parse(values) as CustomValues) : values;
  const visible = new Set(columns.map(({ id }) => id));
  const entries = Object.entries(stored ?? {}).filter(([id]) =>
    visible.has(id),
  );
  return entries.length ? Object.fromEntries(entries) : null;
}
