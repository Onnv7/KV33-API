import { Injectable } from '@nestjs/common';
import { BatchRepository } from '../../../repository/batch.repository';
import { FacilityRepository } from '../../../repository/facility.repository';
import { ManagementHistoryRepository } from '../../../repository/management-history.repository';
import type {
  FacilityBatchStore,
  PreviousBatchImport,
} from '../application/facility-batch-port';
import type { FacilityStatisticsCounts } from '../domain/facility-statistics';

@Injectable()
export class TypeOrmFacilityBatchStore implements FacilityBatchStore {
  constructor(
    private readonly facilityRepository: FacilityRepository,
    private readonly batchRepository: BatchRepository,
    private readonly managementHistoryRepository: ManagementHistoryRepository,
  ) {}

  readStatistics(
    batchId: string,
    accountId?: string,
  ): Promise<FacilityStatisticsCounts> {
    return this.facilityRepository.getStatisticsRaw(batchId, accountId);
  }

  async findPreviousBatchImport(): Promise<PreviousBatchImport | undefined> {
    const [targetBatch, previousBatch] = await this.batchRepository.find({
      order: { createdAt: 'DESC' },
      relations: {
        managementHistoryList: {
          account: true,
          facility: {
            facilityAppendixList: true,
            industry: true,
            facilityScale: true,
            editedBy: { profile: true },
          },
        },
      },
    });
    if (!previousBatch) return;

    const histories = previousBatch.managementHistoryList.filter(
      ({ facility }) => !facility.isDeleted,
    );
    const historiesById = new Map(
      histories.map((history) => [history.id, history]),
    );

    return {
      targetFacilityIds: (targetBatch.managementHistoryList ?? []).map(
        ({ facility }) => facility.id,
      ),
      histories: histories.map(({ id, facility, facilityRecordStatus }) => ({
        id,
        facilityId: facility.id,
        facilityRecordStatus,
      })),
      saveHistories: async (importedHistories) => {
        const rows = importedHistories.map(
          ({ previousHistoryId, facilityRecordStatus }) => {
            const { facility, account, createdAt, updatedAt } =
              historiesById.get(previousHistoryId)!;
            return {
              facility,
              account,
              createdAt,
              updatedAt,
              batch: targetBatch,
              facilityRecordStatus,
            };
          },
        );
        // A single bulk save keeps the import in one TypeORM transaction.
        await this.managementHistoryRepository.save(rows);
      },
    };
  }
}
