import { BatchStatus } from '../../../common/constant/enum.constant';
import {
  assertBatchCanBeCreated,
  assertBatchCanBeDeleted,
  carryOverRecords,
} from '../domain/batch';
import type { BatchFields, BatchStore } from './batch-port';

export class BatchService {
  constructor(private readonly store: BatchStore) {}

  async createBatch({ name }: Pick<BatchFields, 'name'>) {
    assertBatchCanBeCreated(await this.store.listStatuses());
    const records = carryOverRecords(await this.store.listLatestBatchRecords());
    return this.store.create({ name, status: BatchStatus.OPEN }, records);
  }

  async getAllBatches({ page, pageSize }: { page: number; pageSize: number }) {
    const { batches, totalItems } = await this.store.list(
      (page - 1) * pageSize,
      pageSize,
    );
    return { totalPages: Math.ceil(totalItems / pageSize), batchList: batches };
  }

  async deleteBatch(batchId: string) {
    assertBatchCanBeDeleted(await this.store.countFacilities(batchId));
    await this.store.delete(batchId);
  }

  updateBatch(batchId: string, fields: BatchFields) {
    return this.store.update(batchId, fields);
  }
}
