import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  applyFacilitySourceFilters,
  facilitySourceExpression,
} from '../../report/infrastructure/facility-source-values';
import { anyOf } from '../../report/infrastructure/multi-value-filter';
import {
  applyColumnFilters,
  isMultiple,
  visibleColumns,
  withColumnFacets,
} from '../../table-column/infrastructure/column-filters';
import { columnPath } from '../../table-column/infrastructure/column-rows';
import { jsonSortValue } from '../../table-column/infrastructure/column-sort';
import {
  hasOptions,
  type TableColumn,
} from '../../table-column/domain/table-column';
import type { InspectionListQuery } from '../application/inspection-port';

type Query = SelectQueryBuilder<InspectionEntity>;

export async function applyScheduleFilters(
  query: Query,
  manager: EntityManager,
  { ward, type, officer, columns, source }: InspectionListQuery,
) {
  const lists = [
    ["NULLIF(TRIM(facility.ward), '')", ward, 'filter_ward'],
    ['type.id', type, 'filter_type'],
    ['account.id', officer, 'filter_officer'],
  ] as const;
  for (const [expression, values, param] of lists) {
    if (values?.length) query.andWhere(...anyOf(expression, values, param));
  }
  applyFacilitySourceFilters(query, source);
  if (columns?.length) {
    applyColumnFilters(
      query,
      await withColumnFacets(manager, ['schedule', 'facility'], { columns }),
    );
  }
}

const builtinSorts: Record<string, string> = {
  facilityName: 'facility.name',
  pc07Code: 'facility.pc07RecordCode',
  streetName: 'facility.streetName',
  neighborhood: 'facility.neighborhood',
  ward: 'facility.ward',
  officer: "TRIM(CONCAT_WS(' ', profile.firstName, profile.lastName))",
  inspectionType: 'type.name',
  note: 'inspection.registrationNote',
};

function statusRank(latestDay: string) {
  return `CASE WHEN inspection.reportedAt IS NOT NULL THEN 5 WHEN inspection.postponedAt IS NOT NULL THEN 4 WHEN DATE(${latestDay}) < :today THEN 1 WHEN DATE(${latestDay}) = :today THEN 2 ELSE 3 END`;
}

function columnSort(query: Query, column: TableColumn) {
  if (column.sourceKey != null) {
    const expression = facilitySourceExpression(query, column.sourceKey);
    if (expression) return expression;
  }
  query.setParameter(
    'scheduleSortPath',
    columnPath({ ...column, id: column.sourceKey ?? column.id }),
  );
  const stored =
    column.sourceKey == null
      ? 'inspection.scheduleValues'
      : 'facility.customValues';
  const value = jsonSortValue(stored, 'scheduleSortPath');
  if (column.sourceKey != null || !hasOptions(column.type)) return value;
  if (isMultiple(column)) return value;
  const ordered = [...column.options]
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
    .map(({ id }) => id);
  if (!ordered.length) return value;
  query.setParameter('scheduleSortOptions', ordered);
  return `FIELD(JSON_UNQUOTE(JSON_EXTRACT(${stored}, :scheduleSortPath)), :...scheduleSortOptions)`;
}

export async function applyScheduleSort(
  query: Query,
  manager: EntityManager,
  { sortBy, sortDir, newestFirst }: InspectionListQuery,
  latestDay: string,
  today: string,
) {
  const direction = sortDir === 'desc' ? 'DESC' : 'ASC';
  let expression: string | undefined;
  if (sortBy?.startsWith('column:')) {
    const id = sortBy.slice('column:'.length).toLowerCase();
    const columns = await visibleColumns(manager, 'schedule', true);
    const column = columns.find((item) => item.id === id);
    if (column) expression = columnSort(query, column);
  } else if (sortBy === 'status') {
    expression = statusRank(latestDay);
    query.setParameter('today', today);
  } else if (sortBy && Object.hasOwn(builtinSorts, sortBy)) {
    expression = builtinSorts[sortBy];
  }

  if (expression) {
    query
      .addSelect(`(${expression})`, 'schedule_sort')
      .orderBy('schedule_sort', direction);
  } else if (sortBy === 'inspectionDate') {
    query.orderBy('latestDate', direction);
  } else {
    query.orderBy(
      newestFirst ? 'inspection.createdAt' : 'latestDate',
      newestFirst ? 'DESC' : 'ASC',
    );
  }
  return query.addOrderBy('inspection.id', 'ASC');
}
