import { FacilityRecordStatus } from '../../../shared/domain/enums';
import {
  hasOptions,
  type ColumnOption,
  type TableColumn,
} from '../../table-column/domain/table-column';

type Count = number | string | null;
export const emptyValueLabel = 'Chưa nhập';
export type FacilityStatisticsRow = { name: string; count: number };
export type FacilityColumnStatistics = {
  id: string;
  label: string;
  rows: FacilityStatisticsRow[];
};
export type StatisticsOption = Pick<ColumnOption, 'id' | 'label'> & {
  hidden?: boolean;
};
export type StatisticsCount = { id: string | null; count: Count };
export type StatisticsSource =
  | { kind: 'ward'; column: TableColumn }
  | { kind: 'officer'; column: TableColumn }
  | { kind: 'choice'; column: TableColumn };

export interface FacilityStatisticsCounts {
  totalFacilities: { total: Count };
  facilityStatusCounts: {
    facilityRecordStatus: FacilityRecordStatus;
    count: Count;
  }[];
  columns: FacilityColumnStatistics[];
}

export const booleanOptions: StatisticsOption[] = [
  { id: 'true', label: 'Có' },
  { id: 'false', label: 'Không' },
];

export function statisticsSources(columns: TableColumn[]): StatisticsSource[] {
  return columns.flatMap((column): StatisticsSource[] => {
    if (column.hidden) return [];
    if (column.builtin) {
      if (column.id === 'ward') return [{ kind: 'ward', column }];
      if (column.id === 'managementOfficer')
        return [{ kind: 'officer', column }];
      return [];
    }
    if (column.sourceKey != null || column.type == null) return [];
    return column.type === 'BOOLEAN' || hasOptions(column.type)
      ? [{ kind: 'choice', column }]
      : [];
  });
}

export function choiceOptions(column: TableColumn): StatisticsOption[] {
  return column.type === 'BOOLEAN' ? booleanOptions : column.options;
}

export function buildBreakdown(
  column: Pick<TableColumn, 'id' | 'label'>,
  options: StatisticsOption[],
  counts: StatisticsCount[],
): FacilityColumnStatistics {
  const byId = new Map<string, number>();
  let empty = 0;
  for (const { id, count } of counts) {
    const value = Number(count ?? 0);
    const key = id?.trim();
    if (!key) empty += value;
    else byId.set(key, (byId.get(key) ?? 0) + value);
  }
  const known = new Set(options.map(({ id }) => id));
  const rows = options.flatMap(({ id, label, hidden }) => {
    const count = byId.get(id) ?? 0;
    return hidden && !count ? [] : [{ name: label, count }];
  });
  for (const [id, count] of byId) {
    if (!known.has(id) && count) rows.push({ name: id, count });
  }
  if (empty) rows.push({ name: emptyValueLabel, count: empty });
  return { id: column.id, label: column.label, rows };
}

export function summarizeFacilityStatistics({
  totalFacilities,
  facilityStatusCounts,
  columns,
}: FacilityStatisticsCounts) {
  const toNumber = (value: Count | undefined): number => Number(value ?? 0);
  const facilityStatusMap: Record<FacilityRecordStatus, number> = {
    [FacilityRecordStatus.ACTIVE]: 0,
    [FacilityRecordStatus.NEW]: 0,
    [FacilityRecordStatus.ENDED]: 0,
  };
  facilityStatusCounts.forEach(({ facilityRecordStatus, count }) => {
    facilityStatusMap[facilityRecordStatus] = toNumber(count);
  });

  return {
    totalFacilities: {
      total: toNumber(totalFacilities.total),
      active: facilityStatusMap[FacilityRecordStatus.ACTIVE],
      new: facilityStatusMap[FacilityRecordStatus.NEW],
      ended: facilityStatusMap[FacilityRecordStatus.ENDED],
    },
    columns,
  };
}
