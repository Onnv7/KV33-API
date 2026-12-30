import type { EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import { OutreachEntity } from '../../../database/entities/outreach.entity';
import { fullName, lastUpdateOf } from '../../../shared/domain/last-update';
import {
  columnSumsOf,
  findSumColumns,
  selectColumnFacets,
  selectColumnSums,
} from '../../report/infrastructure/column-facets';
import { officerName } from '../../report/infrastructure/inspection-visit-query';
import {
  addFacilitySourceSelects,
  applyFacilitySourceFilters,
  withFacilitySourceValues,
} from '../../report/infrastructure/facility-source-values';
import { filterAnyOf } from '../../report/infrastructure/multi-value-filter';
import type { ColumnTable } from '../../table-column/domain/table-column';

const outreachTables: ColumnTable[] = ['outreach', 'facility'];
import {
  applyColumnFilters,
  visibleColumns,
  visibleValues,
  withColumnFacets,
} from '../../table-column/infrastructure/column-filters';
import type { TableColumn } from '../../table-column/domain/table-column';
import type {
  OutreachListQuery,
  OutreachSummary,
  OutreachSummaryQuery,
  StoredOutreach,
} from '../application/outreach-port';

export async function queryOutreachOfficers(manager: EntityManager) {
  const accounts = await manager.getRepository(AccountEntity).find({
    where: {
      status: AccountStatus.ACTIVE,
      role: { name: Role.INSPECTION_OFFICER },
    },
    relations: { profile: true },
    select: { id: true, profile: { firstName: true, lastName: true } },
    order: { profile: { lastName: 'ASC', firstName: 'ASC' } },
  });
  return accounts.map((account) => ({
    id: account.id,
    fullName: fullName(account) ?? '',
  }));
}

export function outreachOf(
  row: OutreachEntity,
  columns: TableColumn[],
): StoredOutreach {
  return {
    id: row.id,
    day: row.day,
    officerId: row.officerId,
    officerName: fullName(row.officer) ?? row.officer?.username ?? null,
    facilityId: row.facilityId,
    facilityValues: null,
    organisationName: row.organisationName,
    ward: row.ward,
    customValues: visibleValues(row.customValues, columns),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastUpdate: lastUpdateOf(row),
  };
}

function filterOutreach(
  manager: EntityManager,
  { from, to, officerId, ward, source, search }: Partial<OutreachListQuery>,
) {
  const query = manager
    .createQueryBuilder(OutreachEntity, 'outreach')
    .leftJoin('outreach.facility', 'facility');
  if (from !== undefined) query.andWhere('outreach.day >= :from', { from });
  if (to !== undefined) query.andWhere('outreach.day <= :to', { to });
  filterAnyOf(query, 'outreach.officerId', officerId, 'officerId');
  filterAnyOf(query, "NULLIF(TRIM(outreach.ward), '')", ward, 'ward');
  applyFacilitySourceFilters(query, source);
  if (search?.trim()) {
    query.andWhere('LOCATE(:search, outreach.organisationName) > 0', {
      search: search.trim(),
    });
  }
  return query;
}

export async function queryOutreach(
  manager: EntityManager,
  filters: OutreachListQuery,
) {
  const [resolved, columns, facilityColumns] = await Promise.all([
    withColumnFacets(manager, outreachTables, filters),
    visibleColumns(manager, 'outreach'),
    visibleColumns(manager, 'facility'),
  ]);
  const query = applyColumnFilters(filterOutreach(manager, filters), resolved)
    .addSelect('facility.customValues', 'facilityValues')
    .leftJoinAndSelect('outreach.officer', 'officer')
    .leftJoinAndSelect('officer.profile', 'profile')
    .leftJoinAndSelect('outreach.editedBy', 'editor')
    .leftJoinAndSelect('editor.profile', 'editorProfile')
    .orderBy('outreach.day', 'DESC')
    .addOrderBy('outreach.createdAt', 'ASC')
    .addOrderBy('outreach.id', 'ASC')
    .skip((filters.page - 1) * filters.pageSize)
    .take(filters.pageSize);
  addFacilitySourceSelects(query);
  const totalItems = await query.getCount();
  const { entities, raw } = await query.getRawAndEntities();
  const byId = new Map<
    string,
    {
      outreach_id: string;
      facilityValues:
        | string
        | import('../../table-column/domain/table-column').CustomValues
        | null;
    }
  >(
    (
      raw as {
        outreach_id: string;
        facilityValues:
          | string
          | import('../../table-column/domain/table-column').CustomValues
          | null;
      }[]
    ).map((row) => [row.outreach_id, row]),
  );
  return {
    items: entities.map((row) => ({
      ...outreachOf(row, columns),
      facilityValues: row.facilityId
        ? withFacilitySourceValues(
            byId.get(row.id) ?? {},
            visibleValues(
              byId.get(row.id)?.facilityValues ?? null,
              facilityColumns,
            ),
          )
        : null,
    })),
    totalItems,
  };
}

type RawTotals = { rowCount: string | number; facilities: string | number };

export async function queryOutreachSummary(
  manager: EntityManager,
  filters: OutreachSummaryQuery,
): Promise<OutreachSummary> {
  const [resolved, columns] = await Promise.all([
    withColumnFacets(manager, outreachTables, filters),
    findSumColumns(manager, 'outreach'),
  ]);
  const grouped = selectColumnSums(
    applyColumnFilters(filterOutreach(manager, filters), resolved)
      .select('COUNT(*)', 'rowCount')
      .addSelect(
        "COUNT(DISTINCT CASE WHEN outreach.facilityId IS NULL THEN CONCAT('name:', outreach.organisationName) ELSE CONCAT('id:', outreach.facilityId) END)",
        'facilities',
      ),
    'outreach',
    columns,
  );
  const totals = (row?: RawTotals) => ({
    rows: Number(row?.rowCount ?? 0),
    facilities: Number(row?.facilities ?? 0),
    sums: columnSumsOf(row ?? {}, columns),
  });
  const [total, officers, wards, days, columnFacets] = await Promise.all([
    grouped.clone().getRawOne<RawTotals>(),
    grouped
      .clone()
      .leftJoin('outreach.officer', 'officer')
      .leftJoin('officer.profile', 'profile')
      .addSelect('outreach.officerId', 'officerId')
      .addSelect(`MAX(${officerName})`, 'officerName')
      .groupBy('outreach.officerId')
      .orderBy('rowCount', 'DESC')
      .addOrderBy('officerName', 'ASC')
      .addOrderBy('officerId', 'ASC')
      .getRawMany<
        RawTotals & { officerId: string | null; officerName: string | null }
      >(),
    grouped
      .clone()
      .addSelect('outreach.ward', 'ward')
      .groupBy('outreach.ward')
      .orderBy('rowCount', 'DESC')
      .addOrderBy('ward', 'ASC')
      .getRawMany<RawTotals & { ward: string | null }>(),
    grouped
      .clone()
      .addSelect("DATE_FORMAT(outreach.day, '%Y-%m-%d')", 'day')
      .groupBy('outreach.day')
      .orderBy('outreach.day', 'ASC')
      .getRawMany<RawTotals & { day: string }>(),
    selectColumnFacets(
      grouped,
      'rowCount',
      resolved.columnFacets.filter(({ table }) => table === 'outreach'),
      totals,
    ),
  ]);
  return {
    totals: totals(total),
    byOfficer: officers.map(({ officerId, officerName, ...row }) => ({
      officerId,
      officerName,
      ...totals(row),
    })),
    byWard: wards.map(({ ward, ...row }) => ({ ward, ...totals(row) })),
    byDay: days.map(({ day, ...row }) => ({ day, ...totals(row) })),
    sumColumns: columns.map(({ id, label, type }) => ({ id, label, type })),
    columnFacets,
  };
}
