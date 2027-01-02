import type { EntityManager } from 'typeorm';
import { addFacilitySourceSelects } from '../../report/infrastructure/facility-source-values';
import {
  reportedFacility,
  type FacilityReportSnapshot,
} from '../../report/infrastructure/facility-report-snapshot';
import {
  visibleColumns,
  withRecordedFacility,
} from '../../table-column/infrastructure/column-filters';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type { SummaryQuery } from '../../report/application/report-port';
import type {
  ColumnTable,
  TableColumn,
} from '../../table-column/domain/table-column';
import {
  columnSumsOf,
  selectColumnSums,
  findSumColumns,
  selectColumnFacets,
  withColumnFacets,
  type ResolvedFilters,
} from '../../report/infrastructure/column-facets';
import {
  applyFacetFilters,
  selectFacetNames,
  selectFacets,
} from '../../report/infrastructure/facets';
import {
  inRange,
  inspectionVisitQuery,
  selectPage,
  vietnamDaySql,
  withReportedDay,
} from '../../report/infrastructure/inspection-visit-query';
import type {
  PenaltyListQuery,
  PenaltySummary,
  PenaltyTotals,
  StoredPenalty,
} from '../application/penalty-port';

const penaltyDay = vietnamDaySql('penalty.reportedAt');

type RawPenalty = Omit<
  StoredPenalty,
  | 'inspectionType'
  | 'facility'
  | 'lastUpdate'
  | 'inspectionReportedOn'
  | 'penaltyReportedOn'
> &
  Omit<StoredPenalty['facility'], 'id'> & {
    facilityId: string;
    facilitySnapshot: FacilityReportSnapshot | string | null;
    typeId: string;
    typeName: string;
    inspectionReportedAt: Date;
    penaltyReportedAt: Date;
    updatedAt: Date | null;
    editorFirstName: string | null;
    editorLastName: string | null;
  };

function penaltyOf(row: RawPenalty, columns: TableColumn[]): StoredPenalty {
  const { facility, facilityValues } = reportedFacility(row, columns);
  return {
    inspectionId: row.inspectionId,
    facilityValues,
    facility: { ...facility, field: row.field, industry: row.industry },
    inspectionType: { id: row.typeId, name: row.typeName },
    officerId: row.officerId,
    officerName: row.officerName,
    inspectionReportedOn: inspectionToday(row.inspectionReportedAt),
    penaltyReportedOn: inspectionToday(row.penaltyReportedAt),
    customValues: row.customValues,
    sourceSnapshot: row.sourceSnapshot,
    lastUpdate:
      row.updatedAt &&
      lastUpdateOf({
        updatedAt: row.updatedAt,
        editedBy: {
          profile: {
            firstName: row.editorFirstName ?? '',
            lastName: row.editorLastName ?? '',
          },
        },
      }),
  };
}

function base(
  manager: EntityManager,
  filters: ResolvedFilters<Partial<SummaryQuery> & { keyword?: string }>,
) {
  const query = inspectionVisitQuery(manager, filters)
    .innerJoin('i.penalty', 'penalty')
    .andWhere('i.reportedAt IS NOT NULL');
  return applyFacetFilters(
    inRange(withReportedDay(query), penaltyDay, filters),
    filters,
  );
}

const penaltyTables: ColumnTable[] = ['penalty', 'report', 'facility'];

export async function queryPenalties(
  manager: EntityManager,
  filters: PenaltyListQuery,
) {
  const query = base(
    manager,
    withRecordedFacility(
      await withColumnFacets(manager, penaltyTables, filters),
    ),
  );
  selectFacetNames(query, ['field', 'industry'])
    .innerJoin('i.type', 'type')
    .leftJoin('penalty.editedBy', 'editor')
    .leftJoin('editor.profile', 'editorProfile')
    .addSelect('i.id', 'inspectionId')
    .addSelect('facility.id', 'facilityId')
    .addSelect('facility.name', 'name')
    .addSelect(
      "CONCAT_WS(', ', NULLIF(TRIM(facility.streetName), ''), NULLIF(TRIM(facility.neighborhood), ''), NULLIF(TRIM(facility.ward), ''))",
      'address',
    )
    .addSelect('facility.ward', 'ward')
    .addSelect('facility.pc07RecordCode', 'pc07RecordCode')
    .addSelect('facility.customValues', 'facilityValues')
    .addSelect('i.facilitySnapshot', 'facilitySnapshot')
    .addSelect('type.id', 'typeId')
    .addSelect('type.name', 'typeName')
    .addSelect('i.reportedAt', 'inspectionReportedAt')
    .addSelect('penalty.reportedAt', 'penaltyReportedAt')
    .addSelect('penalty.customValues', 'customValues')
    .addSelect('penalty.sourceSnapshot', 'sourceSnapshot')
    .addSelect('penalty.updatedAt', 'updatedAt')
    .addSelect('editorProfile.firstName', 'editorFirstName')
    .addSelect('editorProfile.lastName', 'editorLastName')
    .orderBy('penalty.reportedAt', 'DESC')
    .addOrderBy('i.id', 'DESC');
  addFacilitySourceSelects(query);
  const columns = await visibleColumns(manager, 'facility');
  return selectPage(query, filters, (row: RawPenalty) =>
    penaltyOf(row, columns),
  );
}

type RawTotals = Record<string, number | string | null>;

function totalsOf(row: RawTotals, columns: TableColumn[]): PenaltyTotals {
  return {
    penalties: Number(row.penalties),
    facilities: Number(row.facilities),
    sums: columnSumsOf(row, columns),
  };
}

function selectTotals(query: ReturnType<typeof base>, columns: TableColumn[]) {
  query
    .addSelect('COUNT(*)', 'penalties')
    .addSelect('COUNT(DISTINCT facility.id)', 'facilities');
  return selectColumnSums(query, 'penalty', columns);
}

export async function queryPenaltySummary(
  manager: EntityManager,
  query: SummaryQuery,
): Promise<PenaltySummary> {
  const filters = withRecordedFacility(
    await withColumnFacets(manager, penaltyTables, query),
  );
  const columns = await findSumColumns(manager, 'penalty');
  const totals = (row: RawTotals) => totalsOf(row, columns);
  const grouped = selectTotals(base(manager, filters).select([]), columns);
  const [total, days, facets, columnFacets] = await Promise.all([
    grouped.clone().getRawOne<RawTotals>(),
    grouped
      .clone()
      .addSelect(`DATE_FORMAT(${penaltyDay}, '%Y-%m-%d')`, 'day')
      .groupBy('day')
      .orderBy('day', 'ASC')
      .getRawMany<RawTotals & { day: string }>(),
    selectFacets(grouped, 'penalties', totals),
    selectColumnFacets(grouped, 'penalties', filters.columnFacets, totals),
  ]);
  return {
    ...totals(total ?? {}),
    byDay: days.map((row) => ({ day: row.day, ...totals(row) })),
    facets,
    columnFacets,
    sumColumns: columns.map(({ id, label, type }) => ({ id, label, type })),
  };
}
