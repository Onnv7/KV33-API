import {
  FacilityRecordStatus,
  FireSafetyApprovalStatus,
} from '../../common/constant/enum.constant';
import { ErrorResponseData } from '../../common/constant/response.constant';
import { FacilityService } from './facility.service';

type Deps = {
  facilityRepository?: object;
  batchRepository?: object;
  managementHistoryRepository?: object;
};

function createService(deps: Deps) {
  const unused = {} as never;
  return new FacilityService(
    (deps.facilityRepository ?? {}) as never,
    unused,
    unused,
    unused,
    (deps.batchRepository ?? {}) as never,
    unused,
    unused,
    (deps.managementHistoryRepository ?? {}) as never,
  );
}

describe('FacilityService.importFacilityFromPreviousBatch', () => {
  const opened = { id: 'batch-2', managementHistoryList: [] };
  const closed = {
    id: 'batch-1',
    managementHistoryList: [
      {
        id: 'h1',
        facility: { id: 'f1' },
        facilityRecordStatus: FacilityRecordStatus.ACTIVE,
      },
      {
        id: 'h2',
        facility: { id: 'f2' },
        facilityRecordStatus: FacilityRecordStatus.NEW,
      },
      {
        id: 'h3',
        facility: { id: 'f3' },
        facilityRecordStatus: FacilityRecordStatus.ENDED,
      },
    ],
  };
  const batchRepository = { find: () => Promise.resolve([opened, closed]) };

  it('saves active and new facilities into the latest batch in one save', async () => {
    const save = jest.fn().mockResolvedValue([]);
    await createService({
      batchRepository,
      managementHistoryRepository: { save },
    }).importFacilityFromPreviousBatch();

    // One save of the whole array: TypeORM runs it in a single transaction.
    expect(save.mock.calls).toEqual([
      [
        [
          {
            facility: { id: 'f1' },
            facilityRecordStatus: FacilityRecordStatus.ACTIVE,
            batch: opened,
          },
          {
            facility: { id: 'f2' },
            facilityRecordStatus: FacilityRecordStatus.ACTIVE,
            batch: opened,
          },
        ],
      ],
    ]);
  });

  it('rejects when saving fails', async () => {
    const save = jest.fn().mockRejectedValue(new Error('db down'));
    await expect(
      createService({
        batchRepository,
        managementHistoryRepository: { save },
      }).importFacilityFromPreviousBatch(),
    ).rejects.toThrow('db down');
  });

  it('requires a previous batch', async () => {
    await expect(
      createService({
        batchRepository: { find: () => Promise.resolve([opened]) },
      }).importFacilityFromPreviousBatch(),
    ).rejects.toMatchObject({ errorData: ErrorResponseData.NO_PREVIOUS_BATCH });
  });
});

describe('FacilityService.getFacilityStatistics', () => {
  it('counts facilities without an approval status as not subject to approval', async () => {
    const getStatisticsRaw = () =>
      Promise.resolve({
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
    const result = await createService({
      facilityRepository: { getStatisticsRaw },
    }).getFacilityStatistics('batch-1');

    expect(result.fireSafetyApprovalStatistics).toEqual({
      notSubjectToApproval: 7,
      approvedAndAccepted: 4,
      approvedNotAccepted: 2,
      notApprovedNotAccepted: 1,
    });
  });
});
