import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  type ColumnTable,
  type TableColumn,
} from '../../table-column/domain/table-column';
import { customColumn } from '../../table-column/infrastructure/apply-custom-values';
import {
  columnPath,
  dataTables,
} from '../../table-column/infrastructure/column-rows';
import { columnRows } from '../../table-column/infrastructure/table-column-lock';
import {
  aliases,
  columnValue,
  isMultiple,
  type ColumnFacet,
} from '../../table-column/infrastructure/column-filters';
export {
  applyColumnFilters,
  withColumnFacets,
  columnValue,
  type ColumnFacet,
  type ResolvedFilters,
} from '../../table-column/infrastructure/column-filters';
import type { ColumnFacetRows } from '../application/facets';

type Query = SelectQueryBuilder<InspectionEntity>;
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
