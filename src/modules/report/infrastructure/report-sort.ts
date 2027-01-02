import type { SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import type { TableColumn } from '../../table-column/domain/table-column';
import { columnPath } from '../../table-column/infrastructure/column-rows';
import {
  facilitySourceExpression,
  type SourceKey,
} from './facility-source-values';

export const reportSortExpressions = {
  facility:
    "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(i.facilitySnapshot, '$.name')), facility.name)",
  officer: 'officerName',
  type: 'type.name',
  'report-dates': 'i.reportedAt',
  penalty: 'i.penalty_id',
  postponed: 'i.postponedAt',
  status: 'i.facilityStatus',
} as const;

export function reportSortExpression(
  sortBy: string | undefined,
  reportColumns: TableColumn[],
  facilityColumns: TableColumn[],
  query?: SelectQueryBuilder<InspectionEntity>,
) {
  if (!sortBy) return undefined;
  if (Object.hasOwn(reportSortExpressions, sortBy))
    return reportSortExpressions[sortBy as keyof typeof reportSortExpressions];
  const id = sortBy.startsWith('column:') ? sortBy.slice(7) : '';
  if (!/^[\da-f-]{36}$/i.test(id)) return undefined;
  const reportColumn = reportColumns.find(
    ({ id: columnId }) => columnId === id,
  );
  if (reportColumn?.sourceKey && isSourceKey(reportColumn.sourceKey))
    return query
      ? facilitySourceExpression(query, reportColumn.sourceKey)
      : undefined;
  const sourceColumn = facilityColumns.find(
    ({ id: columnId }) => columnId === reportColumn?.sourceKey,
  );
  if (sourceColumn)
    return `JSON_EXTRACT(facility.customValues, '${columnPath(sourceColumn)}')`;
  if (reportColumn)
    return `JSON_EXTRACT(i.customValues, '${columnPath(reportColumn)}')`;
  const facilityColumn = facilityColumns.find(
    ({ id: columnId }) => columnId === id,
  );
  return facilityColumn
    ? `JSON_EXTRACT(facility.customValues, '${columnPath(facilityColumn)}')`
    : undefined;
}

export function applyReportTextFilters(
  query: SelectQueryBuilder<InspectionEntity>,
  filters: string[] | undefined,
  reportColumns: TableColumn[],
  facilityColumns: TableColumn[],
) {
  filters?.forEach((filter, index) => {
    const separator = filter.indexOf(':');
    if (separator < 1) {
      query.andWhere('1 = 0');
      return;
    }
    const id = filter.slice(0, separator);
    const value = filter.slice(separator + 1).trim();
    if (!value) return;
    const reportColumn = reportColumns.find(
      ({ id: columnId }) => columnId === id,
    );
    const facilityColumn = facilityColumns.find(
      ({ id: columnId }) => columnId === id,
    );
    const linkedFacilityColumn = facilityColumns.find(
      ({ id: columnId }) => columnId === reportColumn?.sourceKey,
    );
    const sourceColumn = facilityColumn ?? linkedFacilityColumn;
    const expression =
      id === 'facility'
        ? reportSortExpressions.facility
        : reportColumn?.sourceKey && isSourceKey(reportColumn.sourceKey)
          ? facilitySourceExpression(query, reportColumn.sourceKey)
          : sourceColumn
            ? `JSON_UNQUOTE(JSON_EXTRACT(facility.customValues, '${columnPath(
                sourceColumn,
              )}'))`
            : reportColumn
              ? `JSON_UNQUOTE(JSON_EXTRACT(i.customValues, '${columnPath(reportColumn)}'))`
              : undefined;
    if (!expression) {
      query.andWhere('1 = 0');
      return;
    }
    query.andWhere(`${expression} LIKE :reportText${index}`, {
      [`reportText${index}`]: `%${value}%`,
    });
  });
  return query;
}

function isSourceKey(value: string): value is SourceKey {
  return [
    'pc07Code',
    'commandCenterCode',
    'streetName',
    'neighborhood',
    'ward',
    'field',
    'industry',
    'managementOfficer',
  ].includes(value);
}
