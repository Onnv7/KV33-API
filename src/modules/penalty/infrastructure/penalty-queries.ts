import type { EntityManager } from 'typeorm';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type { SummaryQuery } from '../../report/application/report-port';
import {
  facilityGroup,
  withFacilityGroup,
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
  | 'violationDescription'
  | 'facility'
  | 'lastUpdate'
  | 'inspectionReportedOn'
  | 'penaltyReportedOn'
  | 'fineMillions'
> &
  Omit<StoredPenalty['facility'], 'id' | 'group'> & {
    facilityId: string;
    facilityGroup: number | string | null;
    typeId: string;
    typeName: string;
    violationDescription: string | null;
    inspectionReportedAt: Date;
    penaltyReportedAt: Date;
    fineMillions: string;
    updatedAt: Date | null;
    editorFirstName: string | null;
    editorLastName: string | null;
  };

function penaltyOf(row: RawPenalty): StoredPenalty {
  return {
    inspectionId: row.inspectionId,
    facility: {
      id: row.facilityId,
      name: row.name,
      address: row.address,
      ward: row.ward,
      pc07RecordCode: row.pc07RecordCode,
      ownerType: row.ownerType,
      group: facilityGroup(row.facilityGroup),
    },
    inspectionType: { id: row.typeId, name: row.typeName },
    violationDescription: row.violationDescription ?? '',
    officerId: row.officerId,
    officerName: row.officerName,
    inspectionReportedOn: inspectionToday(row.inspectionReportedAt),
    penaltyReportedOn: inspectionToday(row.penaltyReportedAt),
    shortcomingCount: Number(row.shortcomingCount),
    violationCount: Number(row.violationCount),
    fineMillions: Number(row.fineMillions),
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
  filters: Partial<SummaryQuery> & { keyword?: string },
) {
  const query = inspectionVisitQuery(manager, filters)
    .innerJoin('i.penalty', 'penalty')
    .andWhere('i.reportedAt IS NOT NULL');
  return inRange(withReportedDay(query), penaltyDay, filters);
}

export function queryPenalties(
  manager: EntityManager,
  filters: PenaltyListQuery,
) {
  const query = withFacilityGroup(base(manager, filters))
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
    .addSelect('appendixGroup.facilityGroup', 'facilityGroup')
    .addSelect('type.id', 'typeId')
    .addSelect('type.name', 'typeName')
    .addSelect('i.reportedAt', 'inspectionReportedAt')
    .addSelect('penalty.reportedAt', 'penaltyReportedAt')
    .addSelect('penalty.shortcomingCount', 'shortcomingCount')
    .addSelect('penalty.violationCount', 'violationCount')
    .addSelect('penalty.fineMillions', 'fineMillions')
    .addSelect('penalty.violationDescription', 'violationDescription')
    .addSelect('penalty.updatedAt', 'updatedAt')
    .addSelect('editorProfile.firstName', 'editorFirstName')
    .addSelect('editorProfile.lastName', 'editorLastName')
    .orderBy('penalty.reportedAt', 'DESC')
    .addOrderBy('i.id', 'DESC');
  if (filters.group !== undefined) {
    if (filters.group === 'none')
      query.andWhere('appendixGroup.facilityGroup IS NULL');
    else
      query.andWhere('appendixGroup.facilityGroup = :group', {
        group: Number(filters.group),
      });
  }
  if (filters.ownerType !== undefined) {
    if (filters.ownerType === 'none')
      query.andWhere('facility.ownerType IS NULL');
    else
      query.andWhere('facility.ownerType = :ownerType', {
        ownerType: filters.ownerType,
      });
  }
  if (filters.typeId !== undefined)
    query.andWhere('type.id = :typeId', { typeId: filters.typeId });
  return selectPage(query, filters, penaltyOf);
}

type RawTotals = Record<keyof PenaltyTotals, number | string | null>;

function totalsOf<T extends RawTotals>({
  penalties,
  facilities,
  shortcomingCount,
  violationCount,
  fineMillions,
  ...group
}: T) {
  return {
    ...group,
    penalties: Number(penalties),
    facilities: Number(facilities),
    shortcomingCount: Number(shortcomingCount),
    violationCount: Number(violationCount),
    fineMillions: Number(fineMillions),
  };
}

function selectTotals(query: ReturnType<typeof base>) {
  return query
    .addSelect('COUNT(*)', 'penalties')
    .addSelect('COUNT(DISTINCT facility.id)', 'facilities')
    .addSelect('SUM(penalty.shortcomingCount)', 'shortcomingCount')
    .addSelect('SUM(penalty.violationCount)', 'violationCount')
    .addSelect('ROUND(SUM(penalty.fineMillions), 3)', 'fineMillions');
}

export async function queryPenaltySummary(
  manager: EntityManager,
  filters: SummaryQuery,
): Promise<PenaltySummary> {
  const query = base(manager, filters);
  const grouped = selectTotals(query.clone().select([]));
  const [total, days, owners, groups, types, officers] = await Promise.all([
    grouped.clone().getRawOne<RawTotals & { facilities: string }>(),
    grouped
      .clone()
      .addSelect(`DATE_FORMAT(${penaltyDay}, '%Y-%m-%d')`, 'day')
      .groupBy('day')
      .orderBy('day', 'ASC')
      .getRawMany<RawTotals & { day: string }>(),
    grouped
      .clone()
      .addSelect('facility.ownerType', 'ownerType')
      .groupBy('ownerType')
      .orderBy('ownerType', 'ASC')
      .getRawMany<
        RawTotals & { ownerType: StoredPenalty['facility']['ownerType'] }
      >(),
    withFacilityGroup(grouped.clone())
      .addSelect('appendixGroup.facilityGroup', 'penaltyGroup')
      .groupBy('penaltyGroup')
      .getRawMany<RawTotals & { penaltyGroup: number | string | null }>(),
    grouped
      .clone()
      .innerJoin('i.type', 'type')
      .addSelect('type.id', 'typeId')
      .addSelect('type.name', 'typeName')
      .groupBy('typeId')
      .addGroupBy('typeName')
      .orderBy('typeName', 'ASC')
      .getRawMany<RawTotals & { typeId: string; typeName: string }>(),
    selectTotals(query)
      .groupBy('officerId')
      .addGroupBy('officerName')
      .orderBy('officerId', 'ASC')
      .getRawMany<
        RawTotals & Pick<StoredPenalty, 'officerId' | 'officerName'>
      >(),
  ]);
  const totals = total ?? {
    penalties: 0,
    facilities: 0,
    shortcomingCount: 0,
    violationCount: 0,
    fineMillions: 0,
  };
  return {
    ...totalsOf(totals),
    byGroup: groups
      .map(({ penaltyGroup, ...row }) => ({
        ...totalsOf(row),
        group: facilityGroup(penaltyGroup),
      }))
      .sort((a, b) => (a.group ?? 3) - (b.group ?? 3)),
    byType: types.map(({ typeId, typeName, ...row }) => ({
      ...totalsOf(row),
      id: typeId,
      name: typeName,
    })),
    byDay: days.map(totalsOf),
    byOwnerType: owners.map(totalsOf),
    officers: officers.map(totalsOf),
  };
}
