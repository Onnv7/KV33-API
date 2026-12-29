import type { BatchStatus } from '../../../shared/domain/enums';
import type { Batch, FacilityRecord } from '../domain/batch';

import type { LastUpdate } from '../../../shared/domain/last-update';
type BatchSummary = Batch & {
  lastUpdate: LastUpdate;
  facilityCount: number;
};

export type BatchFields = Pick<Batch, 'status'> & { note?: string | null };

export interface BatchStore {
  listStatuses(): Promise<BatchStatus[]>;
  listLatestBatchRecords(): Promise<FacilityRecord[]>;
  create(
    fields: BatchFields,
    records: FacilityRecord[],
    actorId: string,
  ): Promise<Batch>;
  list(
    skip: number,
    take: number,
  ): Promise<{ batches: BatchSummary[]; totalItems: number }>;
  update(batchId: string, fields: BatchFields, actorId: string): Promise<Batch>;
  countFacilities(batchId: string): Promise<number | null>;
  delete(batchId: string): Promise<void>;
}
