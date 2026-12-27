import { FacilityRecordStatus } from '../../../shared/domain/enums';
import {
  FacilityBatchService,
  NoPreviousBatchError,
} from '../application/facility-batch-service';
import { TypeOrmFacilityBatchStore } from './typeorm-facility-batch-store';

function createService(
  batchRepository: object,
  managementHistoryRepository: object,
) {
  const store = new TypeOrmFacilityBatchStore(
    {} as never,
    batchRepository as never,
    managementHistoryRepository as never,
  );
  return new FacilityBatchService(store);
}

describe('TypeOrmFacilityBatchStore previous-batch import', () => {
  const opened = { id: 'batch-2', managementHistoryList: [] };
  const createdAt = new Date('2026-12-01T00:00:00.000Z');
  const updatedAt = new Date('2026-12-02T00:00:00.000Z');
  const closed = {
    id: 'batch-1',
    managementHistoryList: [
      {
        id: 'h1',
        facility: { id: 'f1' },
        account: { id: 'account-1' },
        createdAt,
        updatedAt,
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
    await createService(batchRepository, {
      save,
    }).importFacilityFromPreviousBatch();

    // One save of the whole array: TypeORM runs it in a single transaction.
    expect(save.mock.calls).toEqual([
      [
        [
          {
            facility: { id: 'f1' },
            account: { id: 'account-1' },
            createdAt,
            updatedAt,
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
      createService(batchRepository, {
        save,
      }).importFacilityFromPreviousBatch(),
    ).rejects.toThrow('db down');
  });

  it('copies histories for facilities with null built-in values without changing their constraints or data', async () => {
    const facility = {
      id: 'nullable',
      industry: null,
      commandCenter: { id: 'center', code: null },
      pc07RecordCode: null,
      streetName: null,
      neighborhood: null,
      ward: null,
    };
    const save = jest.fn().mockResolvedValue([]);
    const previous = {
      managementHistoryList: [
        {
          id: 'nullable-history',
          facility,
          facilityRecordStatus: FacilityRecordStatus.ACTIVE,
        },
      ],
    };
    await createService(
      { find: () => Promise.resolve([opened, previous]) },
      { save },
    ).importFacilityFromPreviousBatch();
    expect(save).toHaveBeenCalledWith([
      expect.objectContaining({ facility, batch: opened }),
    ]);
  });

  it('requires a previous batch', async () => {
    await expect(
      createService(
        { find: () => Promise.resolve([opened]) },
        {},
      ).importFacilityFromPreviousBatch(),
    ).rejects.toBeInstanceOf(NoPreviousBatchError);
  });
});
