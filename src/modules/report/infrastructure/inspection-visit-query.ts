import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import type { PageQuery, SummaryQuery } from '../application/report-port';
import { filterAnyOf } from './multi-value-filter';

type Query = SelectQueryBuilder<InspectionEntity>;

export const officerName =
  "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', profile.lastName, profile.firstName)), ''), officer.username)";

export function inspectionVisitQuery(
  manager: EntityManager,
  { officerId, keyword }: { officerId?: string[]; keyword?: string },
) {
  const query = manager
    .createQueryBuilder(InspectionEntity, 'i')
    .innerJoin('i.account', 'officer')
    .leftJoin('officer.profile', 'profile')
    .innerJoin('i.facility', 'facility')
    .select('officer.id', 'officerId')
    .addSelect(officerName, 'officerName');
  filterAnyOf(query, 'officer.id', officerId, 'officerId');
  if (keyword) {
    query.andWhere(
      `(LOCATE(:keyword, facility.name) > 0 OR LOCATE(:keyword, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(i.facilitySnapshot, '$.name')), '')) > 0 OR LOCATE(:keyword, facility.pc07RecordCode) > 0 OR LOCATE(:keyword, ${officerName}) > 0)`,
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
  { page, pageSize }: PageQuery,
  map: (row: Raw) => Row,
) {
  const totalItems = await query.getCount();
  const offset = (page - 1) * pageSize;
  if (offset >= totalItems) return { totalItems, items: [] };
  const rows = await query.offset(offset).limit(pageSize).getRawMany<Raw>();
  return { totalItems, items: rows.map(map) };
}
