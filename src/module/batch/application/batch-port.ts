import type { BatchStatus } from '../../../common/constant/enum.constant';
import type { Batch } from '../domain/batch';

export type BatchFields = Pick<Batch, 'name' | 'status'>;

export interface BatchStore {
  listStatuses(): Promise<BatchStatus[]>;
  create(fields: BatchFields): Promise<Batch>;
  list(
    skip: number,
    take: number,
  ): Promise<{ batches: Batch[]; totalItems: number }>;
  update(batchId: string, fields: BatchFields): Promise<Batch>;
  countFacilities(batchId: string): Promise<number | null>;
  delete(batchId: string): Promise<void>;
}
