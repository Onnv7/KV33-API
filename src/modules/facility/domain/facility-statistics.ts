import { FacilityRecordStatus } from '../../../shared/domain/enums';
import type { TableColumn } from '../../table-column/domain/table-column';

type Count = number | string | null;
export type FacilityColumnStatistics = {
  id: string;
  label: string;
  multiple: boolean;
  role: TableColumn['role'];
  rows: { id: string; name: string; count: number }[];
};
export interface FacilityStatisticsCounts {
  totalFacilities: { total: Count };
  facilityStatusCounts: {
    facilityRecordStatus: FacilityRecordStatus;
    count: Count;
  }[];
  columns: FacilityColumnStatistics[];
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
