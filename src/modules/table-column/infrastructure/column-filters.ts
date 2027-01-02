import {
  Brackets,
  type EntityManager,
  type ObjectLiteral,
  type SelectQueryBuilder,
} from 'typeorm';
import {
  hasOptions,
  type ColumnTable,
  type TableColumn,
  type CustomValues,
} from '../domain/table-column';
import { customColumn } from './apply-custom-values';
import { columnPath } from './column-rows';
import { columnRows } from './table-column-lock';

export type ColumnFacet = {
  table: ColumnTable;
  column: TableColumn;
  recorded?: string;
  snapshot?: string;
};
export type ResolvedFilters<T extends { columns?: string[] }> = T & {
  columnFacets: ColumnFacet[];
};

export const aliases = {
  facility: 'facility',
  report: 'i',
  penalty: 'penalty',
  outreach: 'outreach',
  figures: 'figures',
  schedule: 'inspection',
} satisfies Record<ColumnTable, string>;

const valueProperties = {
  facility: 'customValues',
  report: 'customValues',
  penalty: 'customValues',
  outreach: 'customValues',
  figures: 'customValues',
  schedule: 'scheduleValues',
} satisfies Record<ColumnTable, string>;

function storedValues(table: ColumnTable) {
  return `${aliases[table]}.${valueProperties[table]}`;
}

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
      if (
        column.sourceKey == null &&
        (column.type === 'BOOLEAN' || hasOptions(column.type))
      ) {
        columnFacets.push({ table, column });
      }
    }
  }
  return { ...filters, columnFacets };
}

export function columnValue({
  table,
  column,
  recorded,
  snapshot,
}: ColumnFacet) {
  const values = snapshot
    ? `CASE WHEN ${snapshot} IS NULL THEN ${storedValues(table)} ELSE JSON_EXTRACT(${snapshot}, '$.values') END`
    : storedValues(table);
  const stored = `JSON_UNQUOTE(JSON_EXTRACT(${values}, '${columnPath(column)}'))`;
  return recorded ? `COALESCE(${recorded}, ${stored})` : stored;
}

export function withRecordedFacility<T extends { columnFacets: ColumnFacet[] }>(
  filters: T,
  inspection = 'i',
): T {
  return {
    ...filters,
    columnFacets: filters.columnFacets.map((facet) => {
      if (facet.table !== 'facility') return facet;
      const snapshot = `${inspection}.facilitySnapshot`;
      return facet.column.role === 'appendix2' && facet.column.type === 'SELECT'
        ? { ...facet, snapshot, recorded: `${inspection}.appendix2` }
        : { ...facet, snapshot };
    }),
  };
}

export function applyColumnFilters<Entity extends ObjectLiteral>(
  query: SelectQueryBuilder<Entity>,
  { columns = [], columnFacets }: ResolvedFilters<{ columns?: string[] }>,
) {
  const valuesByColumn = new Map<string, { param: string; value: string }[]>();
  columns.forEach((filter, index) => {
    const separator = filter.indexOf(':');
    const id = filter.slice(0, separator);
    valuesByColumn.set(id, [
      ...(valuesByColumn.get(id) ?? []),
      { param: `columnFilter${index}`, value: filter.slice(separator + 1) },
    ]);
  });
  for (const [id, values] of valuesByColumn) {
    const facet = columnFacets.find(({ column }) => column.id === id);
    if (!facet) {
      query.andWhere('1 = 0');
      continue;
    }
    const { table, column } = facet;
    query.andWhere(
      new Brackets((either) => {
        for (const { param, value } of values) {
          if (
            column.type === 'BOOLEAN' &&
            (value === 'none' || value === 'false')
          ) {
            either.orWhere(
              `COALESCE(${columnValue(facet)}, 'false') IN ('false', 'null')`,
            );
          } else if (value === 'none') {
            either.orWhere(`${columnValue(facet)} IS NULL`);
          } else if (isMultiple(column)) {
            either.orWhere(
              `JSON_CONTAINS(${storedValues(table)}, JSON_QUOTE(:${param}), '${columnPath(column)}') = 1`,
              { [param]: value },
            );
          } else {
            either.orWhere(`${columnValue(facet)} = :${param}`, {
              [param]: value,
            });
          }
        }
      }),
    );
  }
  return query;
}

export async function visibleColumns(
  manager: EntityManager,
  table: ColumnTable,
  includeSources = false,
) {
  const rows = await columnRows(manager, table)
    .andWhere('column.builtinKey IS NULL')
    .andWhere('column.hidden = 0')
    .orderBy('column.position', 'ASC')
    .addOrderBy('column.id', 'ASC')
    .getMany();
  return rows
    .map(customColumn)
    .filter((column) => includeSources || column.sourceKey == null);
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
