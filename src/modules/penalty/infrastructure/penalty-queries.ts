import type { EntityManager } from 'typeorm';
import { FacilityAppendix } from '../../../shared/domain/enums';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type { SummaryQuery } from '../../report/application/report-port';
import type {
  ColumnTable,
  TableColumn,
} from '../../table-column/domain/table-column';
import {
  columnSum,
  findSumColumns,
  selectColumnFacets,
  withColumnFacets,
  type ResolvedFilters,
} from '../../report/infrastructure/column-facets';
import {
  appendixMemberships,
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
  Omit<StoredPenalty['facility'], 'id' | 'appendices'> & {
    facilityId: string;
    appendixNames: string | null;
    typeId: string;
    typeName: string;
    inspectionReportedAt: Date;
    penaltyReportedAt: Date;
    updatedAt: Date | null;
    editorFirstName: string | null;
    editorLastName: string | null;
  };

function penaltyOf(row: RawPenalty): StoredPenalty {
  const appendixNames = row.appendixNames?.split(',') ?? [];
  return {
    inspectionId: row.inspectionId,
    facility: {
      id: row.facilityId,
      name: row.name,
      address: row.address,
      ward: row.ward,
      pc07RecordCode: row.pc07RecordCode,
      ownerType: row.ownerType,
      appendices: Object.values(FacilityAppendix).filter((appendix) =>
        appendixNames.includes(appendix),
      ),
      field: row.field,
      industry: row.industry,
      status: row.status,
    },
    inspectionType: { id: row.typeId, name: row.typeName },
    officerId: row.officerId,
    officerName: row.officerName,
    inspectionReportedOn: inspectionToday(row.inspectionReportedAt),
    penaltyReportedOn: inspectionToday(row.penaltyReportedAt),
    customValues: row.customValues,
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
    await withColumnFacets(manager, penaltyTables, filters),
  );
  selectFacetNames(query, ['field', 'industry'])
    .innerJoin('i.type', 'type')
    .leftJoin('penalty.editedBy', 'editor')
    .leftJoin('editor.profile', 'editorProfile')
    .addSelect('i.id', 'inspectionId')
    .addSelect('facility.id', 'facilityId')
    .addSelect('facility.name', 'name')
    .addSelect(
      "CONCAT_WS(', ', facility.streetName, facility.neighborhood, facility.ward)",
      'address',
    )
    .addSelect('facility.ward', 'ward')
    .addSelect('facility.pc07RecordCode', 'pc07RecordCode')
    .addSelect('facility.ownerType', 'ownerType')
    .addSelect(
      appendixMemberships(query)
        .select('GROUP_CONCAT(membershipAppendix.name)')
        .getQuery(),
      'appendixNames',
    )
    .addSelect('facility.facilityStatus', 'status')
    .addSelect('type.id', 'typeId')
    .addSelect('type.name', 'typeName')
    .addSelect('i.reportedAt', 'inspectionReportedAt')
    .addSelect('penalty.reportedAt', 'penaltyReportedAt')
    .addSelect('penalty.customValues', 'customValues')
    .addSelect('penalty.updatedAt', 'updatedAt')
    .addSelect('editorProfile.firstName', 'editorFirstName')
    .addSelect('editorProfile.lastName', 'editorLastName')
    .orderBy('penalty.reportedAt', 'DESC')
    .addOrderBy('i.id', 'DESC');
  return selectPage(query, filters, penaltyOf);
}

type RawTotals = Record<string, number | string | null>;

function totalsOf(row: RawTotals, columns: TableColumn[]): PenaltyTotals {
  return {
    penalties: Number(row.penalties),
    facilities: Number(row.facilities),
    sums: Object.fromEntries(
      columns.map(({ id }, index) => [id, Number(row[`sum${index}`])]),
    ),
  };
}

function selectTotals(query: ReturnType<typeof base>, columns: TableColumn[]) {
  query
    .addSelect('COUNT(*)', 'penalties')
    .addSelect('COUNT(DISTINCT facility.id)', 'facilities');
  columns.forEach((column, index) =>
    query.addSelect(columnSum({ table: 'penalty', column }), `sum${index}`),
  );
  return query;
}

export async function queryPenaltySummary(
  manager: EntityManager,
  query: SummaryQuery,
): Promise<PenaltySummary> {
  const filters = await withColumnFacets(manager, penaltyTables, query);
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
