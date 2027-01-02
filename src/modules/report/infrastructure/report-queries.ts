import {
  appendix2Column,
  facilityStatusColumn,
  recordedFacilityStatus,
} from '../../table-column/domain/facility-status';
import {
  visibleColumns,
  withRecordedFacility,
} from '../../table-column/infrastructure/column-filters';
import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { filterAnyOf, filterYesNo } from './multi-value-filter';
import { InspectionTypeEntity } from '../../../database/entities/inspection-type.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type {
  PendingQuery,
  PendingStatus,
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
import { addFacilitySourceSelects } from './facility-source-values';
import {
  facilityAddressSql,
  reportedFacility,
  type FacilityReportSnapshot,
} from './facility-report-snapshot';
import { applyFacetFilters, selectFacets } from './facets';
import { applyReportTextFilters, reportSortExpression } from './report-sort';
import {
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
const postponed = 'i.postponedAt IS NOT NULL';
const reportedDay = vietnamDaySql('i.reportedAt');
const late = `i.postponedAt IS NULL AND ${reportedDay} > ${scheduledDay}`;

type Query = SelectQueryBuilder<InspectionEntity>;
type RawSchedule = Omit<
  StoredSchedule,
  'facility' | 'postponed' | 'type' | 'facilityStatus'
> &
  Omit<StoredSchedule['facility'], 'id'> & {
    facilityStatus: string | null;
    appendix2: string | null;
    typeId: string;
    typeName: string;
    facilityId: string;
    postponed: number;
    facilityValues: StoredSchedule['facilityValues'] | string | null;
    facilitySnapshot: FacilityReportSnapshot | string | null;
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
    penaltySourceSnapshot: StoredReport['sourceSnapshot'];
    updatedAt: Date;
    editorFirstName: string | null;
    editorLastName: string | null;
  };

function withRecordedGroup(
  values: StoredSchedule['facilityValues'],
  columns: TableColumn[],
  recorded: string | null,
) {
  const column = appendix2Column(columns);
  if (!column || recorded === null) return values;
  return { ...(values ?? {}), [column.id]: recorded };
}

function scheduleOf(row: RawSchedule, columns: TableColumn[]): StoredSchedule {
  const { facility, facilityValues } = reportedFacility(row, columns);
  return {
    facilityValues: withRecordedGroup(facilityValues, columns, row.appendix2),
    facilityStatus: recordedFacilityStatus(columns, row.facilityStatus),
    id: row.id,
    officerId: row.officerId,
    officerName: row.officerName,
    type: { id: row.typeId, name: row.typeName },
    scheduledOn: row.scheduledOn,
    postponed: rawFlag(row.postponed),
    facility,
  };
}

export function rawFlag(value: number | string | null) {
  return Boolean(Number(value));
}

function nullableBoolean(value: number | null) {
  return value === null ? null : rawFlag(value);
}

function reportOf(row: RawReport, columns: TableColumn[]): StoredReport {
  return {
    ...scheduleOf(row, columns),
    reportedOn: inspectionToday(row.reportedAt),
    insuranceRequired: nullableBoolean(row.insuranceRequired),
    note: row.note,
    hasPenalty: rawFlag(row.hasPenalty),
    customValues: row.customValues,
    sourceSnapshot: row.sourceSnapshot,
    penalty:
      row.penaltyReportedAt === null
        ? null
        : {
            reportedOn: inspectionToday(row.penaltyReportedAt),
            customValues: row.penaltyCustomValues,
            sourceSnapshot: row.penaltySourceSnapshot,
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
    FacetFilters & { officerId?: string[]; keyword?: string }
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
  addFacilitySourceSelects(query);
  return query
    .innerJoin('i.type', 'type')
    .addSelect('i.id', 'id')
    .addSelect('i.facilityStatus', 'facilityStatus')
    .addSelect('i.appendix2', 'appendix2')
    .addSelect('type.id', 'typeId')
    .addSelect('type.name', 'typeName')
    .addSelect("DATE_FORMAT(schedule.latest, '%Y-%m-%d')", 'scheduledOn')
    .addSelect(postponed, 'postponed')
    .addSelect('facility.id', 'facilityId')
    .addSelect('facility.name', 'name')
    .addSelect(facilityAddressSql(), 'address')
    .addSelect('facility.ward', 'ward')
    .addSelect('facility.pc07RecordCode', 'pc07RecordCode')
    .addSelect('facility.customValues', 'facilityValues')
    .addSelect('i.facilitySnapshot', 'facilitySnapshot');
}

const reportTables: ColumnTable[] = ['report', 'facility'];

const pendingStatusConditions: Record<PendingStatus, string> = {
  postponed,
  overdue: `i.postponedAt IS NULL AND ${scheduledDay} < :today`,
  today: `i.postponedAt IS NULL AND ${scheduledDay} = :today`,
};

export function filterPendingStatus(
  query: Query,
  statuses: readonly PendingStatus[] | undefined,
  today: string,
) {
  if (!statuses?.length) return query;
  const conditions = [...new Set(statuses)].map(
    (status) => `(${pendingStatusConditions[status]})`,
  );
  return query.andWhere(`(${conditions.join(' OR ')})`, { today });
}

export function filterReportFlags(
  query: Query,
  filters: Pick<ReportListQuery, 'penalty' | 'postponed' | 'facilityStatus'>,
) {
  filterYesNo(query, 'i.penalty_id IS NOT NULL', filters.penalty);
  filterYesNo(query, postponed, filters.postponed);
  return filterAnyOf(
    query,
    "NULLIF(TRIM(i.facilityStatus), '')",
    filters.facilityStatus,
    'facilityStatus',
  );
}

export async function queryPending(
  manager: EntityManager,
  query: PendingQuery,
  today: string,
) {
  const filters = withRecordedFacility(
    await withColumnFacets(manager, reportTables, query),
  );
  const rows = inRange(
    selectSchedule(base(manager, filters)),
    scheduledDay,
    filters,
  )
    .addSelect('i.reportedAt', 'reportedAt')
    .orderBy(scheduledDay, 'ASC')
    .addOrderBy('i.id', 'ASC');
  if (filters.state === 'postponed') rows.andWhere(postponed);
  else rows.andWhere(pending, { today });
  filterPendingStatus(rows, filters.pendingStatus, today);
  const columns = await visibleColumns(manager, 'facility');
  return selectPage(
    rows,
    filters,
    (row: RawSchedule & { reportedAt: Date | null }) => ({
      ...scheduleOf(row, columns),
      reportedOn: row.reportedAt ? inspectionToday(row.reportedAt) : null,
    }),
  );
}

export async function queryNotificationSchedule(
  manager: EntityManager,
  range: Pick<SummaryQuery, 'officerId' | 'from' | 'to'>,
) {
  return inRange(
    base(manager, { officerId: range.officerId, columnFacets: [] }),
    scheduledDay,
    range,
  )
    .innerJoin('i.type', 'type')
    .select('facility.name', 'name')
    .addSelect('facility.ward', 'ward')
    .addSelect('type.name', 'type')
    .addSelect(postponed, 'postponed')
    .orderBy(scheduledDay, 'ASC')
    .addOrderBy('i.id', 'ASC')
    .getRawMany<{
      name: string;
      ward: string | null;
      type: string;
      postponed: number | string;
    }>();
}

export function countNotificationInspections(
  manager: EntityManager,
  day: string,
) {
  return reported(inspectionVisitQuery(manager, {}), {
    from: day,
    to: day,
  }).getCount();
}

export async function queryNotificationPendingOfficers(
  manager: EntityManager,
  today: string,
) {
  const rows = await base(manager, { columnFacets: [] })
    .andWhere(pending, { today })
    .addSelect('COUNT(*)', 'count')
    .groupBy('officer.id')
    .addGroupBy('profile.firstName')
    .addGroupBy('profile.lastName')
    .addGroupBy('officer.username')
    .orderBy('officerName', 'ASC')
    .getRawMany<{ officerName: string; count: string | number }>();
  return rows.map(({ officerName, count }) => ({
    name: officerName,
    count: Number(count),
  }));
}

export async function queryReports(
  manager: EntityManager,
  query: ReportListQuery,
) {
  const filters = withRecordedFacility(
    await withColumnFacets(manager, reportTables, query),
  );
  const rows = selectSchedule(reported(base(manager, filters), filters))
    .leftJoin('i.penalty', 'penalty')
    .leftJoin('i.editedBy', 'editor')
    .leftJoin('editor.profile', 'editorProfile')
    .addSelect('i.reportedAt', 'reportedAt')
    .addSelect('i.insuranceRequired', 'insuranceRequired')
    .addSelect('i.note', 'note')
    .addSelect('i.customValues', 'customValues')
    .addSelect('i.sourceSnapshot', 'sourceSnapshot')
    .addSelect('penalty.sourceSnapshot', 'penaltySourceSnapshot')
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
  filterReportFlags(rows, filters);
  const columns = await visibleColumns(manager, 'facility');
  const reportColumns = await visibleColumns(manager, 'report');
  applyReportTextFilters(rows, query.text, reportColumns, columns);
  const sort = reportSortExpression(query.sortBy, reportColumns, columns, rows);
  if (sort)
    rows
      .orderBy(sort, query.sortDir === 'desc' ? 'DESC' : 'ASC')
      .addOrderBy('i.id', 'ASC');
  return selectPage(rows, filters, (row: RawReport) => reportOf(row, columns));
}

type RawTotals = Record<string, string | number | null>;

async function reportGroups(
  manager: EntityManager,
  filters: ResolvedFilters<SummaryQuery>,
  columns: TableColumn[],
  insurance: ColumnFacet | undefined,
): Promise<ReportGroup[]> {
  const query = reported(base(manager, filters), filters)
    .addSelect('i.facilityStatus', 'facilityStatus')
    .addSelect('COUNT(*)', 'visits')
    .addSelect(`COUNT(CASE WHEN ${late} THEN 1 END)`, 'late')
    .groupBy('officer.id')
    .addGroupBy(officerName)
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
    .andWhere(`(${postponed} OR (${pending}))`, { today })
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
  const filters = withRecordedFacility(
    await withColumnFacets(manager, reportTables, query),
  );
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
    facilityStatusColumn:
      facilityStatusColumn(
        filters.columnFacets
          .filter(({ table }) => table === 'facility')
          .map(({ column }) => column),
      ) ?? null,
  };
}
