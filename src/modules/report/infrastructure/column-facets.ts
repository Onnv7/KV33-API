import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  hasOptions,
  type ColumnTable,
  type TableColumn,
} from '../../table-column/domain/table-column';
import { customColumn } from '../../table-column/infrastructure/apply-custom-values';
import {
  columnPath,
  dataTables,
} from '../../table-column/infrastructure/column-rows';
import { columnRows } from '../../table-column/infrastructure/table-column-lock';
import type { ColumnFacetRows, FacetFilters } from '../application/facets';

type Query = SelectQueryBuilder<InspectionEntity>;
export type ColumnFacet = { table: ColumnTable; column: TableColumn };
export type ResolvedFilters<T extends FacetFilters> = T & {
  columnFacets: ColumnFacet[];
};

const aliases = {
  facility: 'facility',
  report: 'i',
  penalty: 'penalty',
} satisfies Record<ColumnTable, string>;

function isMultiple({ type }: TableColumn) {
  return type === 'MULTI_DROPLIST' || type === 'MULTI_SELECT';
}

export async function withColumnFacets<T extends FacetFilters>(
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

export async function findSumColumns(
  manager: EntityManager,
  table: ColumnTable,
) {
  const rows = await columnRows(manager, table)
    .andWhere('column.builtinKey IS NULL')
    .andWhere('column.hidden = 0')
    .andWhere("column.type IN ('INTEGER', 'NUMBER', 'MONEY')")
    .orderBy('column.position', 'ASC')
    .getMany();
  return rows.map(customColumn);
}

export function columnSum(facet: ColumnFacet) {
  return `COALESCE(SUM(CAST(${columnValue(facet)} AS DECIMAL(40, 6))), 0)`;
}

export function applyColumnFilters(
  query: Query,
  { columns = [], columnFacets }: ResolvedFilters<FacetFilters>,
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

function optionName({ options, type }: TableColumn, id: string) {
  if (type === 'BOOLEAN') return id === 'true' ? 'Có' : 'Không';
  return options.find((option) => option.id === id)?.label ?? '';
}

export async function selectColumnFacets<Raw, Totals>(
  totals: Query,
  mainFigure: keyof Totals & string,
  facets: ColumnFacet[],
  mapTotals: (row: Raw) => Totals,
): Promise<ColumnFacetRows<Totals>[]> {
  const results: ColumnFacetRows<Totals>[] = [];
  for (const facet of facets) {
    const { table, column } = facet;
    const query = totals.clone();
    let value = columnValue(facet);
    if (isMultiple(column)) {
      query.leftJoin(
        `(SELECT stored_row.id AS rowId, choice.optionId FROM \`${dataTables[table]}\` stored_row, JSON_TABLE(stored_row.custom_values, '${columnPath(column)}[*]' COLUMNS (optionId VARCHAR(36) PATH '$')) choice)`,
        'columnChoice',
        `columnChoice.rowId = ${aliases[table]}.id`,
      );
      value = 'columnChoice.optionId';
    }
    const rows = await query
      .addSelect(`COALESCE(${value}, 'none')`, 'facetId')
      .groupBy('facetId')
      .orderBy(mainFigure, 'DESC')
      .addOrderBy('facetId', 'ASC')
      .getRawMany<Raw & { facetId: string }>();
    results.push({
      id: column.id,
      label: column.label,
      multiple: isMultiple(column),
      rows: rows.map(({ facetId, ...raw }) => ({
        id: facetId,
        name: optionName(column, facetId),
        ...mapTotals(raw as Raw),
      })),
    });
  }
  return results;
}

export function selectColumnSums(
  query: Query,
  table: ColumnTable,
  columns: TableColumn[],
) {
  columns.forEach((column, index) => {
    query.addSelect(columnSum({ table, column }), `sum${index}`);
  });
  return query;
}

export function columnSumsOf(
  row: Record<string, unknown>,
  columns: TableColumn[],
): Record<string, number> {
  return Object.fromEntries(
    columns.map(({ id }, index) => [id, Number(row[`sum${index}`] ?? 0)]),
  );
}
