import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { WardEntity } from '../../../database/entities/ward.entity';
import type { TableColumn } from '../../table-column/domain/table-column';
import { columnPath } from '../../table-column/infrastructure/column-rows';
import { columnRows } from '../../table-column/infrastructure/table-column-lock';
import { effectiveColumns } from '../../table-column/infrastructure/typeorm-table-column-store';
import {
  buildBreakdown,
  choiceOptions,
  statisticsSources,
  type FacilityColumnStatistics,
  type StatisticsSource,
} from '../domain/facility-statistics';

type BaseQuery = () => SelectQueryBuilder<FacilityEntity>;
type Raw = Record<string, string | number | null>;

const wardValue = "NULLIF(TRIM(facility.ward), '')";
const officerName =
  "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', officerProfile.firstName, officerProfile.lastName)), ''), officer.username)";

export async function countChoiceColumn(
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
): Promise<FacilityColumnStatistics> {
  const options = choiceOptions(column);
  const stored = `JSON_EXTRACT(facility.customValues, '${columnPath(column)}')`;
  const counts = query.select([]);
  options.forEach(({ id }, index) => {
    const value =
      column.type === 'BOOLEAN'
        ? `CAST('${id === 'true' ? 'true' : 'false'}' AS JSON)`
        : `JSON_QUOTE(:choice${index})`;
    counts.addSelect(
      `COUNT(DISTINCT CASE WHEN JSON_CONTAINS(${stored}, ${value}) = 1 THEN facility.id END)`,
      `choice${index}`,
    );
    if (column.type !== 'BOOLEAN') counts.setParameter(`choice${index}`, id);
  });
  counts.addSelect(
    `COUNT(DISTINCT CASE WHEN ${stored} IS NULL OR JSON_TYPE(${stored}) = 'NULL' OR ${stored} = JSON_ARRAY() THEN facility.id END)`,
    'emptyCount',
  );
  const raw = await counts.getRawOne<Raw>();
  return buildBreakdown(column, options, [
    ...options.map(({ id }, index) => ({
      id,
      count: raw?.[`choice${index}`] ?? 0,
    })),
    { id: null, count: raw?.emptyCount ?? 0 },
  ]);
}

export async function countWardColumn(
  manager: EntityManager,
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
): Promise<FacilityColumnStatistics> {
  const [wards, raw] = await Promise.all([
    manager.getRepository(WardEntity).find({ order: { name: 'ASC' } }),
    query
      .select(wardValue, 'wardName')
      .addSelect('COUNT(DISTINCT facility.id)', 'count')
      .groupBy(wardValue)
      .getRawMany<Raw>(),
  ]);
  return buildBreakdown(
    column,
    wards.map(({ name, isActive }) => ({
      id: name,
      label: name,
      hidden: !isActive,
    })),
    raw.map(({ wardName, count }) => ({
      id: wardName == null ? null : String(wardName),
      count,
    })),
  );
}

export async function countOfficerColumn(
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
): Promise<FacilityColumnStatistics> {
  const raw = await query
    .leftJoin('history.account', 'officer')
    .leftJoin('officer.profile', 'officerProfile')
    .select('officer.id', 'officerId')
    .addSelect(`MAX(${officerName})`, 'officerName')
    .addSelect('COUNT(DISTINCT facility.id)', 'count')
    .groupBy('officer.id')
    .getRawMany<Raw>();
  const officers = raw
    .filter(({ officerId }) => officerId != null)
    .map(({ officerId, officerName }) => ({
      id: String(officerId),
      label: String(officerName ?? ''),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  return buildBreakdown(
    column,
    officers,
    raw.map(({ officerId, count }) => ({
      id: officerId == null ? null : String(officerId),
      count,
    })),
  );
}

function countSource(
  manager: EntityManager,
  baseQuery: BaseQuery,
  { kind, column }: StatisticsSource,
) {
  if (kind === 'ward') return countWardColumn(manager, baseQuery(), column);
  if (kind === 'officer') return countOfficerColumn(baseQuery(), column);
  return countChoiceColumn(baseQuery(), column);
}

export async function countFacilityColumns(
  manager: EntityManager,
  baseQuery: BaseQuery,
): Promise<FacilityColumnStatistics[]> {
  const rows = await columnRows(manager, 'facility').getMany();
  const sources = statisticsSources(effectiveColumns('facility', rows));
  return Promise.all(
    sources.map((source) => countSource(manager, baseQuery, source)),
  );
}
