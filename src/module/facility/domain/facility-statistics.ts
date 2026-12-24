import {
  FacilityAppendix,
  FacilityRecordStatus,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../../common/constant/enum.constant';

type Count = number | string | null;

export interface FacilityStatisticsCounts {
  totalFacilities: { total: Count };
  facilityStatusCounts: {
    facilityRecordStatus: FacilityRecordStatus;
    count: Count;
  }[];
  appendixCounts: { appendix: FacilityAppendix; count: Count }[];
  approvalStatusCounts: {
    status: FireSafetyApprovalStatus | null;
    count: Count;
  }[];
  ownerTypeCounts: { ownerType: OwnerType; count: Count }[];
}

export function summarizeFacilityStatistics({
  totalFacilities,
  facilityStatusCounts,
  appendixCounts,
  approvalStatusCounts,
  ownerTypeCounts,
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

  const facilityAppendixMap: Record<FacilityAppendix, number> = {
    [FacilityAppendix.APPENDIX_2_GROUP_1]: 0,
    [FacilityAppendix.APPENDIX_2_GROUP_2]: 0,
    [FacilityAppendix.APPENDIX_3]: 0,
    [FacilityAppendix.APPENDIX_7]: 0,
  };
  appendixCounts.forEach(({ appendix, count }) => {
    facilityAppendixMap[appendix] = toNumber(count);
  });

  const fireSafetyApprovalMap: Record<FireSafetyApprovalStatus, number> = {
    [FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED]: 0,
    [FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED]: 0,
    [FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED]: 0,
  };
  approvalStatusCounts.forEach(({ status, count }) => {
    if (status !== null) fireSafetyApprovalMap[status] = toNumber(count);
  });

  const ownerTypeStatistics = { individual: 0, organization: 0 };
  ownerTypeCounts.forEach(({ ownerType, count }) => {
    if (ownerType === OwnerType.INDIVIDUAL) {
      ownerTypeStatistics.individual = toNumber(count);
    } else if (ownerType === OwnerType.ORGANIZATION) {
      ownerTypeStatistics.organization = toNumber(count);
    }
  });

  return {
    totalFacilities: {
      total: toNumber(totalFacilities.total),
      active: facilityStatusMap[FacilityRecordStatus.ACTIVE],
      new: facilityStatusMap[FacilityRecordStatus.NEW],
      ended: facilityStatusMap[FacilityRecordStatus.ENDED],
    },
    facilityAppendixStatistics: {
      appendix2Group1: facilityAppendixMap[FacilityAppendix.APPENDIX_2_GROUP_1],
      appendix2Group2: facilityAppendixMap[FacilityAppendix.APPENDIX_2_GROUP_2],
      appendix3: facilityAppendixMap[FacilityAppendix.APPENDIX_3],
      appendix4: facilityAppendixMap[FacilityAppendix.APPENDIX_7],
    },
    fireSafetyApprovalStatistics: {
      // Facilities outside approval scope are stored without a status.
      notSubjectToApproval: toNumber(
        approvalStatusCounts.find(({ status }) => status === null)?.count,
      ),
      approvedAndAccepted:
        fireSafetyApprovalMap[FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED],
      approvedNotAccepted:
        fireSafetyApprovalMap[FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED],
      notApprovedNotAccepted:
        fireSafetyApprovalMap[
          FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED
        ],
    },
    ownerTypeStatistics,
  };
}
