import { FacilityRecordStatus } from '../../../common/constant/enum.constant';

export interface PreviousBatchHistory {
  id: string;
  facilityId: string;
  facilityRecordStatus: FacilityRecordStatus;
}

export interface ImportedHistory {
  previousHistoryId: string;
  facilityRecordStatus: FacilityRecordStatus.ACTIVE;
}

export function planPreviousBatchImport(
  histories: readonly PreviousBatchHistory[],
  targetFacilityIds: readonly string[],
): ImportedHistory[] {
  return histories
    .filter(
      ({ facilityId, facilityRecordStatus }) =>
        facilityRecordStatus !== FacilityRecordStatus.ENDED &&
        !targetFacilityIds.includes(facilityId),
    )
    .map(({ id }) => ({
      previousHistoryId: id,
      facilityRecordStatus: FacilityRecordStatus.ACTIVE,
    }));
}
