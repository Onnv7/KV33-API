import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { WardEntity } from '../../../database/entities/ward.entity';
import type { TableColumn } from '../../table-column/domain/table-column';
import { columnPath } from '../../table-column/infrastructure/column-rows';
import { columnRows } from '../../table-column/infrastructure/table-column-lock';
import { effectiveColumns } from '../../table-column/infrastructure/typeorm-table-column-store';
import {
  appendixOptionLabel,
  approvalAppendix,
  booleanOptions,
  buildBreakdown,
  inAppendixLabel,
  outsideAppendixLabel,
  outsideApprovalLabel,
  choiceOptions,
  statisticsSources,
  type FacilityColumnStatistics,
  type StatisticsSource,
} from '../domain/facility-statistics';

type BaseQuery = () => SelectQueryBuilder<FacilityEntity>;
type Raw = Record<string, string | number | null>;

const wardValue = "NULLIF(TRIM(facility.ward), '')";
const officerName =
  "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', officerProfile.lastName, officerProfile.firstName)), ''), officer.username)";

export async function countChoiceColumn(
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
): Promise<FacilityColumnStatistics> {
  const stored = `JSON_EXTRACT(facility.customValues, '${columnPath(column)}')`;
  if (column.type === 'BOOLEAN')
    return countBooleanColumn(query, column, stored);
  const options = choiceOptions(column);
  const counts = query.select([]);
  options.forEach(({ id }, index) => {
    counts.addSelect(
      `COUNT(DISTINCT CASE WHEN JSON_CONTAINS(${stored}, JSON_QUOTE(:choice${index})) = 1 THEN facility.id END)`,
      `choice${index}`,
    );
    counts.setParameter(`choice${index}`, id);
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

const storedValue = (column: TableColumn) =>
  `JSON_EXTRACT(facility.customValues, '${columnPath(column)}')`;

export async function countAppendixColumn(
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
): Promise<FacilityColumnStatistics[]> {
  const stored = storedValue(column);
  const counts = query.select('COUNT(DISTINCT facility.id)', 'totalCount');
  column.options.forEach(({ id }, index) => {
    counts.addSelect(
      `COUNT(DISTINCT CASE WHEN JSON_CONTAINS(${stored}, JSON_QUOTE(:appendix${index})) = 1 THEN facility.id END)`,
      `appendix${index}`,
    );
    counts.setParameter(`appendix${index}`, id);
  });
  const raw = await counts.getRawOne<Raw>();
  const total = Number(raw?.totalCount ?? 0);
  return column.options.flatMap((option, index) => {
    const inside = Number(raw?.[`appendix${index}`] ?? 0);
    if (option.hidden && !inside) return [];
    return [
      {
        id: `${column.id}:${option.id}`,
        label: appendixOptionLabel(option),
        rows: [
          { name: inAppendixLabel, count: inside },
          { name: outsideAppendixLabel, count: total - inside },
        ],
      },
    ];
  });
}

export async function countApprovalColumn(
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
  appendix: TableColumn,
): Promise<FacilityColumnStatistics> {
  const stored = storedValue(column);
  const inScope = `JSON_CONTAINS(${storedValue(appendix)}, JSON_QUOTE(:approvalAppendix)) = 1`;
  const missing = `(${stored} IS NULL OR JSON_TYPE(${stored}) = 'NULL' OR JSON_UNQUOTE(${stored}) = '')`;
  const counts = query
    .select(
      `COUNT(DISTINCT CASE WHEN ${missing} AND ${inScope} THEN facility.id END)`,
      'emptyCount',
    )
    .addSelect(
      `COUNT(DISTINCT CASE WHEN ${missing} AND NOT (${inScope} <=> 1) THEN facility.id END)`,
      'outsideCount',
    )
    .setParameter('approvalAppendix', approvalAppendix);
  column.options.forEach(({ id }, index) => {
    counts.addSelect(
      `COUNT(DISTINCT CASE WHEN JSON_UNQUOTE(${stored}) = :choice${index} THEN facility.id END)`,
      `choice${index}`,
    );
    counts.setParameter(`choice${index}`, id);
  });
  const raw = await counts.getRawOne<Raw>();
  const breakdown = buildBreakdown(column, column.options, [
    ...column.options.map(({ id }, index) => ({
      id,
      count: raw?.[`choice${index}`] ?? 0,
    })),
    { id: null, count: raw?.emptyCount ?? 0 },
  ]);
  const outside = Number(raw?.outsideCount ?? 0);
  if (outside)
    breakdown.rows.push({ name: outsideApprovalLabel, count: outside });
  return breakdown;
}

async function countBooleanColumn(
  query: SelectQueryBuilder<FacilityEntity>,
  column: TableColumn,
  stored: string,
): Promise<FacilityColumnStatistics> {
  const raw = await query
    .select(
      `COUNT(DISTINCT CASE WHEN JSON_CONTAINS(${stored}, CAST('true' AS JSON)) = 1 THEN facility.id END)`,
      'yesCount',
    )
    .addSelect('COUNT(DISTINCT facility.id)', 'totalCount')
    .getRawOne<Raw>();
  const yes = Number(raw?.yesCount ?? 0);
  const no = Number(raw?.totalCount ?? 0) - yes;
  return buildBreakdown(column, booleanOptions, [
    { id: 'true', count: yes },
    { id: 'false', count: no },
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

async function countSource(
  manager: EntityManager,
  baseQuery: BaseQuery,
  source: StatisticsSource,
): Promise<FacilityColumnStatistics[]> {
  const { column } = source;
  if (source.kind === 'ward')
    return [await countWardColumn(manager, baseQuery(), column)];
  if (source.kind === 'officer')
    return [await countOfficerColumn(baseQuery(), column)];
  if (source.kind === 'appendix')
    return countAppendixColumn(baseQuery(), column);
  if (source.kind === 'approval')
    return [await countApprovalColumn(baseQuery(), column, source.appendix)];
  return [await countChoiceColumn(baseQuery(), column)];
}

export async function countFacilityColumns(
  manager: EntityManager,
  baseQuery: BaseQuery,
): Promise<FacilityColumnStatistics[]> {
  const rows = await columnRows(manager, 'facility').getMany();
  const sources = statisticsSources(effectiveColumns('facility', rows));
  const counted = await Promise.all(
    sources.map((source) => countSource(manager, baseQuery, source)),
  );
  return counted.flat();
}
