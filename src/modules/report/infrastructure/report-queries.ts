import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { AppendixEntity } from '../../../database/entities/appendix.entity';
import { CoordinatingAgencyEntity } from '../../../database/entities/coordinating-agency.entity';
import { InspectionTypeEntity } from '../../../database/entities/inspection-type.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import { FacilityAppendix } from '../../../shared/domain/enums';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type {
  PendingQuery,
  ReportListQuery,
  StoredReport,
  StoredSchedule,
  SummaryQuery,
} from '../application/report-port';
import { findReportAgencies } from './agency-queries';
import type {
  CatalogVisits,
  DayVisits,
  ReportGroup,
  ScheduleGroup,
} from '../domain/report-summary';

const officerName =
  "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', profile.firstName, profile.lastName)), ''), officer.username)";
const scheduledDay = 'DATE(schedule.latest)';
const pending = `i.reportedAt IS NULL AND ${scheduledDay} <= :today`;
const reportedDay =
  "DATE(COALESCE(CONVERT_TZ(i.reportedAt, :localZone, '+07:00'), TIMESTAMPADD(MINUTE, :toVietnam, i.reportedAt)))";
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
    | 'hasInsurance'
    | 'hasPenalty'
    | 'coordinatingAgencies'
  > & {
    reportedAt: Date;
    insuranceRequired: number | null;
    hasInsurance: number | null;
    hasPenalty: number;
    updatedAt: Date;
    editorFirstName: string | null;
    editorLastName: string | null;
  };

function facilityGroup(value: number | string | null) {
  if (value === 1 || value === '1') return 1;
  if (value === 2 || value === '2') return 2;
  return null;
}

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
    hasInsurance: nullableBoolean(row.hasInsurance),
    coordinatingAgencies: [],
    guidelineCount: row.guidelineCount,
    note: row.note,
    hasPenalty: Boolean(row.hasPenalty),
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
  { officerId, keyword }: { officerId?: string; keyword?: string },
) {
  const query = manager
    .createQueryBuilder(InspectionEntity, 'i')
    .innerJoin('i.account', 'officer')
    .leftJoin('officer.profile', 'profile')
    .innerJoin('i.facility', 'facility')
    .leftJoin(
      (subquery) =>
        subquery
          .from(InspectionRescheduleEntity, 'r')
          .select('r.inspection_id', 'inspectionId')
          .addSelect('MAX(r.date)', 'latest')
          .groupBy('r.inspection_id'),
      'schedule',
      'schedule.inspectionId = i.id',
    )
    .select('officer.id', 'officerId')
    .addSelect(officerName, 'officerName');
  if (officerId !== undefined)
    query.andWhere('officer.id = :officerId', { officerId });
  if (keyword) {
    query.andWhere(
      `(LOCATE(:keyword, facility.name) > 0 OR LOCATE(:keyword, facility.pc07RecordCode) > 0 OR LOCATE(:keyword, ${officerName}) > 0)`,
      { keyword },
    );
  }
  return query;
}

function withFacilityGroup(query: Query) {
  return query.leftJoin(
    (subquery) =>
      subquery
        .from('facility_appendix', 'fa')
        .innerJoin(AppendixEntity, 'appendix', 'appendix.id = fa.appendix_id')
        .select('fa.facility_id', 'facilityId')
        .addSelect(
          'MIN(CASE appendix.name WHEN :groupOne THEN 1 WHEN :groupTwo THEN 2 END)',
          'facilityGroup',
        )
        .addSelect('MAX(appendix.name = :appendixSeven)', 'inAppendix7')
        .setParameters({
          groupOne: FacilityAppendix.APPENDIX_2_GROUP_1,
          groupTwo: FacilityAppendix.APPENDIX_2_GROUP_2,
          appendixSeven: FacilityAppendix.APPENDIX_7,
        })
        .groupBy('fa.facility_id'),
    'appendixGroup',
    'appendixGroup.facilityId = facility.id',
  );
}

function inRange(
  query: Query,
  day: string,
  { from, to }: Partial<SummaryQuery>,
) {
  if (from !== undefined) query.andWhere(`${day} >= :from`, { from });
  if (to !== undefined) query.andWhere(`${day} <= :to`, { to });
  return query;
}

function reported(query: Query, range: Partial<SummaryQuery>) {
  return inRange(
    withReportedDay(query).andWhere('i.reportedAt IS NOT NULL'),
    reportedDay,
    range,
  );
}

function withReportedDay(query: Query) {
  return query.setParameters({
    localZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    toVietnam: 420 + new Date().getTimezoneOffset(),
  });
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

async function selectPage<Raw, Row>(
  query: Query,
  { page, pageSize }: PendingQuery,
  map: (row: Raw) => Row,
) {
  const totalItems = await query.getCount();
  const offset = (page - 1) * pageSize;
  if (offset >= totalItems) return { totalItems, items: [] };
  const rows = await query.offset(offset).limit(pageSize).getRawMany<Raw>();
  return { totalItems, items: rows.map(map) };
}

export function queryPending(
  manager: EntityManager,
  filters: PendingQuery,
  today: string,
) {
  const query = selectSchedule(base(manager, filters))
    .andWhere(pending, { today })
    .orderBy(scheduledDay, 'ASC')
    .addOrderBy('i.id', 'ASC');
  return selectPage(query, filters, scheduleOf);
}

export async function queryReports(
  manager: EntityManager,
  filters: ReportListQuery,
) {
  const query = selectSchedule(reported(base(manager, filters), filters))
    .leftJoin('i.editedBy', 'editor')
    .leftJoin('editor.profile', 'editorProfile')
    .addSelect('i.reportedAt', 'reportedAt')
    .addSelect('i.facilityStatus', 'facilityStatus')
    .addSelect('i.insuranceRequired', 'insuranceRequired')
    .addSelect('i.hasInsurance', 'hasInsurance')
    .addSelect('i.guidelineCount', 'guidelineCount')
    .addSelect('i.note', 'note')
    .addSelect('i.penalty_id IS NOT NULL', 'hasPenalty')
    .addSelect('i.updatedAt', 'updatedAt')
    .addSelect('editorProfile.firstName', 'editorFirstName')
    .addSelect('editorProfile.lastName', 'editorLastName')
    .orderBy('i.reportedAt', 'DESC')
    .addOrderBy('i.id', 'DESC');
  if (filters.onlyLate) query.andWhere(late);
  const page = await selectPage(query, filters, reportOf);
  const agencies = await findReportAgencies(
    manager,
    page.items.map(({ id }) => id),
  );
  return {
    ...page,
    items: page.items.map((report) => ({
      ...report,
      coordinatingAgencies: agencies.get(report.id) ?? [],
    })),
  };
}

async function reportGroups(
  manager: EntityManager,
  filters: SummaryQuery,
): Promise<ReportGroup[]> {
  const rows = await withFacilityGroup(
    reported(base(manager, filters), filters),
  )
    .addSelect('appendixGroup.facilityGroup', 'group')
    .addSelect('i.facilityStatus', 'facilityStatus')
    .addSelect('COUNT(*)', 'visits')
    .addSelect(`COUNT(CASE WHEN ${late} THEN 1 END)`, 'late')
    .addSelect('COALESCE(SUM(i.guidelineCount), 0)', 'guidelines')
    .addSelect(
      'COUNT(CASE WHEN i.insuranceRequired = 1 THEN 1 END)',
      'insuranceRequired',
    )
    .addSelect(
      'COUNT(CASE WHEN i.hasInsurance = 1 THEN 1 END)',
      'insuranceBought',
    )
    .addSelect(
      'COUNT(CASE WHEN i.insuranceRequired = 1 AND i.hasInsurance = 0 THEN 1 END)',
      'insuranceMissing',
    )
    .groupBy('officer.id')
    .addGroupBy(officerName)
    .addGroupBy('appendixGroup.facilityGroup')
    .addGroupBy('i.facilityStatus')
    .getRawMany<ReportGroup>();
  return rows.map((row) => ({
    ...row,
    group: facilityGroup(row.group),
    visits: Number(row.visits),
    late: Number(row.late),
    guidelines: Number(row.guidelines),
    insuranceRequired: Number(row.insuranceRequired),
    insuranceBought: Number(row.insuranceBought),
    insuranceMissing: Number(row.insuranceMissing),
  }));
}

async function catalogVisits(
  manager: EntityManager,
  filters: SummaryQuery,
  relation: 'type' | 'coordinatingAgencies',
  entity: typeof InspectionTypeEntity | typeof CoordinatingAgencyEntity,
): Promise<CatalogVisits[]> {
  const [active, used] = await Promise.all([
    manager.findBy(entity, { isActive: true }),
    reported(base(manager, filters), filters)
      .innerJoin(`i.${relation}`, 'item')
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
  filters: SummaryQuery,
): Promise<DayVisits[]> {
  const rows = await reported(base(manager, filters), filters)
    .select(`DATE_FORMAT(${reportedDay}, '%Y-%m-%d')`, 'day')
    .addSelect('COUNT(*)', 'visits')
    .addSelect(`COUNT(CASE WHEN ${late} THEN 1 END)`, 'late')
    .groupBy('day')
    .orderBy('day', 'ASC')
    .getRawMany<DayVisits>();
  return rows.map((row) => ({
    day: row.day,
    visits: Number(row.visits),
    late: Number(row.late),
  }));
}

async function scheduleGroups(
  manager: EntityManager,
  filters: SummaryQuery,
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
  filters: SummaryQuery,
  today: string,
) {
  const [reports, schedules, types, agencies, days] = await Promise.all([
    reportGroups(manager, filters),
    scheduleGroups(manager, filters, today),
    catalogVisits(manager, filters, 'type', InspectionTypeEntity),
    catalogVisits(
      manager,
      filters,
      'coordinatingAgencies',
      CoordinatingAgencyEntity,
    ),
    dayVisits(manager, filters),
  ]);
  return { reports, schedules, types, agencies, days };
}
