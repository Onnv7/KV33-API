import { AppendixEntity } from '../../../database/entities/appendix.entity';
import { FacilityAppendix } from '../../../shared/domain/enums';
import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import type { PendingQuery, SummaryQuery } from '../application/report-port';

type Query = SelectQueryBuilder<InspectionEntity>;

export const officerName =
  "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', profile.firstName, profile.lastName)), ''), officer.username)";

export function inspectionVisitQuery(
  manager: EntityManager,
  { officerId, keyword }: { officerId?: string; keyword?: string },
) {
  const query = manager
    .createQueryBuilder(InspectionEntity, 'i')
    .innerJoin('i.account', 'officer')
    .leftJoin('officer.profile', 'profile')
    .innerJoin('i.facility', 'facility')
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

export function vietnamDaySql(column: string) {
  return `DATE(COALESCE(CONVERT_TZ(${column}, :localZone, '+07:00'), TIMESTAMPADD(MINUTE, :toVietnam, ${column})))`;
}

export function inRange(
  query: Query,
  day: string,
  { from, to }: Partial<SummaryQuery>,
) {
  if (from !== undefined) query.andWhere(`${day} >= :from`, { from });
  if (to !== undefined) query.andWhere(`${day} <= :to`, { to });
  return query;
}

export function withReportedDay(query: Query) {
  return query.setParameters({
    localZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    toVietnam: 420 + new Date().getTimezoneOffset(),
  });
}

export async function selectPage<Raw, Row>(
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

export function facilityGroup(value: number | string | null): 1 | 2 | null {
  if (value === 1 || value === '1') return 1;
  if (value === 2 || value === '2') return 2;
  return null;
}

export function withFacilityGroup(query: Query) {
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
