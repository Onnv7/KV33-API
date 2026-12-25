import type { FacilityStatisticsCounts } from '../domain/facility-statistics';
import type {
  ImportedHistory,
  PreviousBatchHistory,
} from '../domain/previous-batch-import';

export interface PreviousBatchImport {
  histories: readonly PreviousBatchHistory[];
  targetFacilityIds: readonly string[];
  saveHistories(histories: readonly ImportedHistory[]): Promise<void>;
}

export interface FacilityBatchStore {
  readStatistics(
    batchId: string,
    accountId?: string,
  ): Promise<FacilityStatisticsCounts>;
  findPreviousBatchImport(): Promise<PreviousBatchImport | undefined>;
}
