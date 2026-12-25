import type { BatchStatus } from '../../../common/constant/enum.constant';
import type { Batch, FacilityRecord } from '../domain/batch';

import type { LastUpdate } from '../../../common/model/last-update';
export type BatchSummary = Batch & {
  lastUpdate: LastUpdate;
  facilityCount: number;
};

export type BatchFields = Pick<Batch, 'name' | 'status'>;

export interface BatchStore {
  nameExists(name: string, exceptBatchId?: string): Promise<boolean>;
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
