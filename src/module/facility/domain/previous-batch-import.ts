import { FacilityRecordStatus } from '../../../common/constant/enum.constant';

export interface PreviousBatchHistory {
  id: string;
  facilityRecordStatus: FacilityRecordStatus;
}

export interface ImportedHistory {
  previousHistoryId: string;
  facilityRecordStatus: FacilityRecordStatus.ACTIVE;
}

export function planPreviousBatchImport(
  histories: readonly PreviousBatchHistory[],
): ImportedHistory[] {
  return histories
    .filter(
      ({ facilityRecordStatus }) =>
        facilityRecordStatus === FacilityRecordStatus.ACTIVE ||
        facilityRecordStatus === FacilityRecordStatus.NEW,
    )
    .map(({ id }) => ({
      previousHistoryId: id,
      facilityRecordStatus: FacilityRecordStatus.ACTIVE,
    }));
}
