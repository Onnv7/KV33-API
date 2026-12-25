import { summarizeFacilityStatistics } from '../domain/facility-statistics';
import { planPreviousBatchImport } from '../domain/previous-batch-import';
import type { FacilityBatchStore } from './facility-batch-port';

export class NoPreviousBatchError extends Error {}

export class FacilityBatchService {
  constructor(private readonly store: FacilityBatchStore) {}

  async getFacilityStatistics(batchId: string, accountId?: string) {
    const counts = await this.store.readStatistics(batchId, accountId);
    return summarizeFacilityStatistics(counts);
  }

  async importFacilityFromPreviousBatch(): Promise<void> {
    const previousBatch = await this.store.findPreviousBatchImport();
    if (!previousBatch) throw new NoPreviousBatchError();

    await previousBatch.saveHistories(
      planPreviousBatchImport(
        previousBatch.histories,
        previousBatch.targetFacilityIds,
      ),
    );
  }
}
