import type { EntityManager } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import {
  facilitySourceKeys,
  type CustomValues,
  type TableColumn,
} from '../../table-column/domain/table-column';
import { visibleValues } from '../../table-column/infrastructure/column-filters';
import {
  addFacilitySourceSelects,
  withFacilitySourceValues,
} from './facility-source-values';
import { customValueText } from '../../table-column/domain/custom-value-text';
import type {
  FacilityChange,
  FacilityReportSnapshot,
  LiveFacility,
  ReportedFacility,
} from '../domain/reported-facility';

export type { FacilityReportSnapshot, ReportedFacility };

export const facilityAddressSql = (alias = 'facility') =>
  `CONCAT_WS(', ', NULLIF(TRIM(${alias}.streetName), ''), NULLIF(TRIM(${alias}.neighborhood), ''), NULLIF(TRIM(${alias}.ward), ''))`;

function parsed<T>(value: T | string | null | undefined): T | null {
  if (value == null) return null;
  return typeof value === 'string' ? (JSON.parse(value) as T) : value;
}

export async function captureFacilitySnapshot(
  manager: EntityManager,
  facilityId: string,
): Promise<FacilityReportSnapshot | null> {
  const query = manager
    .createQueryBuilder(FacilityEntity, 'facility')
    .select('facility.name', 'name')
    .addSelect(facilityAddressSql(), 'address')
    .addSelect('facility.ward', 'ward')
    .addSelect('facility.pc07RecordCode', 'pc07RecordCode')
    .addSelect('facility.customValues', 'facilityValues')
    .where('facility.id = :facilityId', { facilityId });
  addFacilitySourceSelects(query);
  const row = await query.getRawOne<
    Omit<FacilityReportSnapshot, 'values'> & {
      facilityValues: CustomValues | string | null;
    }
  >();
  if (!row) return null;
  return {
    name: row.name,
    address: row.address,
    ward: row.ward,
    pc07RecordCode: row.pc07RecordCode,
    values: withFacilitySourceValues(row, parsed(row.facilityValues)),
  };
}

const sourceLabels: Partial<Record<string, string>> = {
  field: 'Lĩnh vực',
  industry: 'Ngành nghề',
};

function facilityChanges(
  snapshot: FacilityReportSnapshot,
  live: LiveFacility,
  liveValues: CustomValues,
  columns: TableColumn[],
): FacilityChange[] {
  const fields: FacilityChange[] = [
    { label: 'Tên cơ sở', reported: snapshot.name, current: live.name },
    { label: 'Địa chỉ', reported: snapshot.address, current: live.address },
    {
      label: 'Mã hồ sơ PC07',
      reported: snapshot.pc07RecordCode ?? '',
      current: live.pc07RecordCode ?? '',
    },
    ...Object.entries(sourceLabels).map(([key, label]) => ({
      label: label ?? key,
      reported: String(snapshot.values[key] ?? ''),
      current: String(liveValues[key] ?? ''),
    })),
    ...columns
      .filter((column) => column.sourceKey == null)
      .map((column) => ({
        label: column.label,
        reported: customValueText(column, snapshot.values[column.id]),
        current: customValueText(column, liveValues[column.id]),
      })),
  ];
  return fields.filter(
    ({ reported, current }) =>
      (reported ?? '').trim() !== (current ?? '').trim(),
  );
}

export function reportedFacility(
  row: Omit<LiveFacility, 'id'> & {
    facilityId: string;
    facilityValues: CustomValues | string | null;
    facilitySnapshot?: FacilityReportSnapshot | string | null;
  },
  columns: TableColumn[],
): { facility: ReportedFacility; facilityValues: CustomValues } {
  const live: LiveFacility = {
    id: row.facilityId,
    name: row.name,
    address: row.address,
    ward: row.ward,
    pc07RecordCode: row.pc07RecordCode,
  };
  const snapshot = parsed(row.facilitySnapshot);
  if (!snapshot)
    return {
      facility: live,
      facilityValues: withFacilitySourceValues(
        row,
        visibleValues(row.facilityValues, columns),
      ),
    };
  const changes = facilityChanges(
    snapshot,
    live,
    withFacilitySourceValues(row, parsed(row.facilityValues)),
    columns,
  );
  return {
    facility: {
      id: live.id,
      name: snapshot.name,
      address: snapshot.address,
      ward: snapshot.ward,
      pc07RecordCode: snapshot.pc07RecordCode,
      ...(changes.length ? { changes } : {}),
    },
    facilityValues: {
      ...visibleValues(snapshot.values, columns),
      ...Object.fromEntries(
        facilitySourceKeys.map((key) => [key, snapshot.values[key] ?? null]),
      ),
    },
  };
}
