import { FireSafetyApprovalStatus } from '../../../common/constant/enum.constant';
import { summarizeFacilityStatistics } from './facility-statistics';

describe('summarizeFacilityStatistics', () => {
  it('counts facilities without an approval status as not subject to approval', () => {
    const result = summarizeFacilityStatistics({
      totalFacilities: { total: '14' },
      facilityStatusCounts: [],
      appendixCounts: [],
      approvalStatusCounts: [
        { status: null, count: '7' },
        {
          status: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED,
          count: '4',
        },
        {
          status: FireSafetyApprovalStatus.APPROVED_NOT_ACCEPTED,
          count: '2',
        },
        {
          status: FireSafetyApprovalStatus.NOT_APPROVED_NOT_ACCEPTED,
          count: '1',
        },
      ],
      ownerTypeCounts: [],
    });

    expect(result.fireSafetyApprovalStatistics).toEqual({
      notSubjectToApproval: 7,
      approvedAndAccepted: 4,
      approvedNotAccepted: 2,
      notApprovedNotAccepted: 1,
    });
  });
});
