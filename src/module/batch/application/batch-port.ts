import type { BatchStatus } from '../../../common/constant/enum.constant';
import type { Batch, FacilityRecord } from '../domain/batch';

export type BatchSummary = Batch & { facilityCount: number };

export type BatchFields = Pick<Batch, 'name' | 'status'>;

export interface BatchStore {
  nameExists(name: string, exceptBatchId?: string): Promise<boolean>;
  listStatuses(): Promise<BatchStatus[]>;
  listLatestBatchRecords(): Promise<FacilityRecord[]>;
  create(fields: BatchFields, records: FacilityRecord[]): Promise<Batch>;
  list(
    skip: number,
    take: number,
  ): Promise<{ batches: BatchSummary[]; totalItems: number }>;
  update(batchId: string, fields: BatchFields): Promise<Batch>;
  countFacilities(batchId: string): Promise<number | null>;
  delete(batchId: string): Promise<void>;
}
