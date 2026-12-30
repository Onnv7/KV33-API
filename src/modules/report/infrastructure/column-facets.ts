import type { EntityManager, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import {
  type ColumnTable,
  type TableColumn,
} from '../../table-column/domain/table-column';
import { customColumn } from '../../table-column/infrastructure/apply-custom-values';
import {
  columnPath,
  dataTables,
  valueColumns,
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

export async function findSumColumns(
  manager: EntityManager,
  table: ColumnTable,
) {
  const query = columnRows(manager, table).andWhere(
    'column.builtinKey IS NULL',
  );
  if (table === 'outreach') {
    query.andWhere("column.type IN ('INTEGER', 'MONEY')");
  } else {
    query
      .andWhere('column.hidden = 0')
      .andWhere(
        table === 'figures'
          ? "column.type IN ('INTEGER', 'NUMBER')"
          : "column.type IN ('INTEGER', 'NUMBER', 'MONEY')",
      );
  }
  const rows = await query.orderBy('column.position', 'ASC').getMany();
  return rows.map(customColumn).filter((column) => column.sourceKey == null);
}

export function columnSum(facet: ColumnFacet) {
  return `COALESCE(SUM(CAST(${columnValue(facet)} AS DECIMAL(40, 6))), 0)`;
}

function optionName({ options, type }: TableColumn, id: string) {
  if (type === 'BOOLEAN') return id === 'true' ? 'Có' : 'Không';
  return options.find((option) => option.id === id)?.label ?? '';
}

export async function selectColumnFacets<
  Raw,
  Totals,
  Entity extends ObjectLiteral,
>(
  totals: SelectQueryBuilder<Entity>,
  mainFigure: (keyof Raw | keyof Totals) & string,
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
        `(SELECT stored_row.id AS rowId, choice.optionId FROM \`${dataTables[table]}\` stored_row, JSON_TABLE(stored_row.${valueColumns[table]}, '${columnPath(column)}[*]' COLUMNS (optionId VARCHAR(36) PATH '$')) choice)`,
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

export function selectColumnSums<Entity extends ObjectLiteral>(
  query: SelectQueryBuilder<Entity>,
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
