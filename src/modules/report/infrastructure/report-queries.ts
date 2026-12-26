import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { InspectionTypeEntity } from '../../../database/entities/inspection-type.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type {
  PendingQuery,
  ReportFacetTotals,
  ReportListQuery,
  StoredReport,
  StoredSchedule,
  SummaryQuery,
} from '../application/report-port';
import type { FacetFilters } from '../application/facets';
import {
  columnSumsOf,
  columnValue,
  findSumColumns,
  selectColumnSums,
  selectColumnFacets,
  type ColumnFacet,
  withColumnFacets,
  type ResolvedFilters,
} from './column-facets';
import { applyFacetFilters, selectFacets } from './facets';
import {
  facilityGroup,
  withFacilityGroup,
  inspectionVisitQuery,
  officerName,
  inRange,
  withReportedDay,
  selectPage,
  vietnamDaySql,
} from './inspection-visit-query';
import type {
  TableColumn,
  ColumnTable,
} from '../../table-column/domain/table-column';
import type {
  CatalogVisits,
  DayVisits,
  ReportGroup,
  ScheduleGroup,
} from '../domain/report-summary';

const scheduledDay = 'DATE(schedule.latest)';
const pending = `i.reportedAt IS NULL AND ${scheduledDay} <= :today`;
const reportedDay = vietnamDaySql('i.reportedAt');
const late = `i.postponedAt IS NULL AND ${reportedDay} > ${scheduledDay}`;

type Query = SelectQueryBuilder<InspectionEntity>;
type RawSchedule = Omit<StoredSchedule, 'facility' | 'postponed' | 'type'> &
  Omit<StoredSchedule['facility'], 'id' | 'group' | 'inAppendix7'> & {
    typeId: string;
    typeName: string;
    facilityId: string;
    facilityGroup: number | string | null;
    inAppendix7: number | string | null;
    postponed: number;
  };
type RawReport = RawSchedule &
  Omit<
    StoredReport,
    | keyof StoredSchedule
    | 'reportedOn'
    | 'lastUpdate'
    | 'insuranceRequired'
    | 'hasPenalty'
    | 'penalty'
  > & {
    reportedAt: Date;
    insuranceRequired: number | null;
    hasPenalty: number;
    penaltyReportedAt: Date | null;
    penaltyCustomValues: StoredReport['customValues'];
    updatedAt: Date;
    editorFirstName: string | null;
    editorLastName: string | null;
  };

function scheduleOf(row: RawSchedule): StoredSchedule {
  return {
    id: row.id,
    officerId: row.officerId,
    officerName: row.officerName,
    type: { id: row.typeId, name: row.typeName },
    scheduledOn: row.scheduledOn,
    postponed: Boolean(row.postponed),
    facility: {
      id: row.facilityId,
      name: row.name,
      address: row.address,
      ward: row.ward,
      pc07RecordCode: row.pc07RecordCode,
      ownerType: row.ownerType,
      group: facilityGroup(row.facilityGroup),
      inAppendix7: Number(row.inAppendix7) === 1,
    },
  };
}

function nullableBoolean(value: number | null) {
  return value === null ? null : Boolean(Number(value));
}

function reportOf(row: RawReport): StoredReport {
  return {
    ...scheduleOf(row),
    reportedOn: inspectionToday(row.reportedAt),
    facilityStatus: row.facilityStatus,
    insuranceRequired: nullableBoolean(row.insuranceRequired),
    note: row.note,
    hasPenalty: Boolean(row.hasPenalty),
    customValues: row.customValues,
    penalty:
      row.penaltyReportedAt === null
        ? null
        : {
            reportedOn: inspectionToday(row.penaltyReportedAt),
            customValues: row.penaltyCustomValues,
          },
    lastUpdate: lastUpdateOf({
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
  filters: ResolvedFilters<
    FacetFilters & { officerId?: string; keyword?: string }
  >,
) {
  return applyFacetFilters(
    inspectionVisitQuery(manager, filters),
    filters,
  ).leftJoin(
    (subquery) =>
      subquery
        .from(InspectionRescheduleEntity, 'r')
        .select('r.inspection_id', 'inspectionId')
        .addSelect('MAX(r.date)', 'latest')
        .groupBy('r.inspection_id'),
    'schedule',
    'schedule.inspectionId = i.id',
  );
}

function reported(query: Query, range: Partial<SummaryQuery>) {
  return inRange(
    withReportedDay(query).andWhere('i.reportedAt IS NOT NULL'),
    reportedDay,
    range,
  );
}

function selectSchedule(query: Query) {
  return withFacilityGroup(query)
    .innerJoin('i.type', 'type')
    .addSelect('i.id', 'id')
    .addSelect('type.id', 'typeId')
    .addSelect('type.name', 'typeName')
    .addSelect("DATE_FORMAT(schedule.latest, '%Y-%m-%d')", 'scheduledOn')
    .addSelect('i.postponedAt IS NOT NULL', 'postponed')
    .addSelect('facility.id', 'facilityId')
    .addSelect('facility.name', 'name')
    .addSelect(
      "CONCAT_WS(', ', facility.streetName, facility.neighborhood, facility.ward)",
      'address',
    )
    .addSelect('facility.ward', 'ward')
    .addSelect('facility.pc07RecordCode', 'pc07RecordCode')
    .addSelect('facility.ownerType', 'ownerType')
    .addSelect('appendixGroup.facilityGroup', 'facilityGroup')
    .addSelect('appendixGroup.inAppendix7', 'inAppendix7');
}

const reportTables: ColumnTable[] = ['report', 'facility'];

export async function queryPending(
  manager: EntityManager,
  query: PendingQuery & FacetFilters,
  today: string,
) {
  const filters = await withColumnFacets(manager, reportTables, query);
  const rows = selectSchedule(base(manager, filters))
    .andWhere(pending, { today })
    .orderBy(scheduledDay, 'ASC')
    .addOrderBy('i.id', 'ASC');
  return selectPage(rows, filters, scheduleOf);
}

export async function queryReports(
  manager: EntityManager,
  query: ReportListQuery,
) {
  const filters = await withColumnFacets(manager, reportTables, query);
  const rows = selectSchedule(reported(base(manager, filters), filters))
    .leftJoin('i.penalty', 'penalty')
    .leftJoin('i.editedBy', 'editor')
    .leftJoin('editor.profile', 'editorProfile')
    .addSelect('i.reportedAt', 'reportedAt')
    .addSelect('i.facilityStatus', 'facilityStatus')
    .addSelect('i.insuranceRequired', 'insuranceRequired')
    .addSelect('i.note', 'note')
    .addSelect('i.customValues', 'customValues')
    .addSelect('penalty.customValues', 'penaltyCustomValues')
    .addSelect('i.penalty_id IS NOT NULL', 'hasPenalty')
    .addSelect('penalty.reportedAt', 'penaltyReportedAt')
    .addSelect('i.updatedAt', 'updatedAt')
    .addSelect('editorProfile.firstName', 'editorFirstName')
    .addSelect('editorProfile.lastName', 'editorLastName')
    .orderBy('i.reportedAt', 'DESC')
    .addOrderBy('i.id', 'DESC');
  if (filters.onlyLate) rows.andWhere(late);
  if (filters.withoutPenalty) rows.andWhere('i.penalty_id IS NULL');
  return selectPage(rows, filters, reportOf);
}

type RawTotals = Record<string, string | number | null>;

async function reportGroups(
  manager: EntityManager,
  filters: ResolvedFilters<SummaryQuery>,
  columns: TableColumn[],
  insurance: ColumnFacet | undefined,
): Promise<ReportGroup[]> {
  const query = withFacilityGroup(reported(base(manager, filters), filters))
    .addSelect('appendixGroup.facilityGroup', 'legacyGroup')
    .addSelect('i.facilityStatus', 'facilityStatus')
    .addSelect('COUNT(*)', 'visits')
    .addSelect(`COUNT(CASE WHEN ${late} THEN 1 END)`, 'late')
    .groupBy('officer.id')
    .addGroupBy(officerName)
    .addGroupBy('appendixGroup.facilityGroup')
    .addGroupBy('i.facilityStatus');
  selectColumnSums(query, 'report', columns);
  if (insurance) {
    const value = columnValue(insurance);
    query
      .addSelect(
        'COUNT(CASE WHEN i.insuranceRequired = 1 THEN 1 END)',
        'insuranceRequired',
      )
      .addSelect(
        `COUNT(CASE WHEN ${value} = 'true' THEN 1 END)`,
        'insuranceBought',
      )
      .addSelect(
        `COUNT(CASE WHEN i.insuranceRequired = 1 AND COALESCE(${value}, 'false') <> 'true' THEN 1 END)`,
        'insuranceMissing',
      );
  }
  const rows = await query.getRawMany<
    RawTotals &
      Pick<ReportGroup, 'officerId' | 'officerName' | 'facilityStatus'>
  >();
  return rows.map((row) => ({
    officerId: row.officerId,
    officerName: row.officerName,
    facilityStatus: row.facilityStatus,
    group: facilityGroup(row.legacyGroup),
    visits: Number(row.visits),
    late: Number(row.late),
    sums: columnSumsOf(row, columns),
    insurance: insurance
      ? {
          required: Number(row.insuranceRequired),
          bought: Number(row.insuranceBought),
          missing: Number(row.insuranceMissing),
        }
      : null,
  }));
}

async function catalogVisits(
  manager: EntityManager,
  filters: ResolvedFilters<SummaryQuery>,
): Promise<CatalogVisits[]> {
  const [active, used] = await Promise.all([
    manager.findBy(InspectionTypeEntity, { isActive: true }),
    reported(base(manager, filters), filters)
      .innerJoin('i.type', 'item')
      .select('item.id', 'id')
      .addSelect('item.name', 'name')
      .addSelect('COUNT(*)', 'visits')
      .groupBy('item.id')
      .addGroupBy('item.name')
      .getRawMany<CatalogVisits>(),
  ]);
  const visits = new Map<string, CatalogVisits>(
    active.map(({ id, name }) => [id, { id, name, visits: 0 }]),
  );
  for (const row of used)
    visits.set(row.id, { ...row, visits: Number(row.visits) });
  return [...visits.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'vi'),
  );
}

async function dayVisits(
  manager: EntityManager,
  filters: ResolvedFilters<SummaryQuery>,
  columns: TableColumn[],
): Promise<DayVisits[]> {
  const query = reported(base(manager, filters), filters)
    .select(`DATE_FORMAT(${reportedDay}, '%Y-%m-%d')`, 'day')
    .addSelect('COUNT(*)', 'visits')
    .addSelect(`COUNT(CASE WHEN ${late} THEN 1 END)`, 'late')
    .groupBy('day')
    .orderBy('day', 'ASC');
  const rows = await selectColumnSums(query, 'report', columns).getRawMany<
    RawTotals & { day: string }
  >();
  return rows.map((row) => ({
    day: row.day,
    visits: Number(row.visits),
    late: Number(row.late),
    sums: columnSumsOf(row, columns),
  }));
}

async function scheduleGroups(
  manager: EntityManager,
  filters: ResolvedFilters<SummaryQuery>,
  today: string,
): Promise<ScheduleGroup[]> {
  const rows = await inRange(base(manager, filters), scheduledDay, filters)
    .andWhere(`(i.postponedAt IS NOT NULL OR (${pending}))`, { today })
    .addSelect('COUNT(i.postponedAt)', 'postponed')
    .addSelect(`COUNT(CASE WHEN ${pending} THEN 1 END)`, 'pending')
    .groupBy('officer.id')
    .addGroupBy(officerName)
    .getRawMany<ScheduleGroup>();
  return rows.map((row) => ({
    ...row,
    postponed: Number(row.postponed),
    pending: Number(row.pending),
  }));
}

export async function queryReportGroups(
  manager: EntityManager,
  query: SummaryQuery,
  today: string,
) {
  const filters = await withColumnFacets(manager, reportTables, query);
  const columns = await findSumColumns(manager, 'report');
  const insurance = filters.columnFacets.find(
    ({ table, column }) =>
      table === 'report' &&
      column.role === 'insurance' &&
      column.type === 'BOOLEAN',
  );
  const facetTotals = reported(inspectionVisitQuery(manager, filters), filters)
    .select('COUNT(*)', 'visits')
    .addSelect('COUNT(DISTINCT facility.id)', 'facilities');
  selectColumnSums(facetTotals, 'report', columns);
  applyFacetFilters(facetTotals, filters);
  const mapTotals = (row: RawTotals): ReportFacetTotals => ({
    visits: Number(row.visits),
    facilities: Number(row.facilities),
    sums: columnSumsOf(row, columns),
  });
  const [reports, schedules, types, days, facets, columnFacets] =
    await Promise.all([
      reportGroups(manager, filters, columns, insurance),
      scheduleGroups(manager, filters, today),
      catalogVisits(manager, filters),
      dayVisits(manager, filters, columns),
      selectFacets(facetTotals, 'visits', mapTotals),
      selectColumnFacets(
        facetTotals,
        'visits',
        filters.columnFacets,
        mapTotals,
      ),
    ]);
  return {
    reports,
    schedules,
    types,
    days,
    facets,
    columnFacets,
    sumColumns: columns.map(({ id, label, type }) => ({ id, label, type })),
    insuranceAvailable: Boolean(insurance),
  };
}
