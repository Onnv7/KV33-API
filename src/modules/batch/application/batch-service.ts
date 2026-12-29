import { Role, BatchStatus } from '../../../shared/domain/enums';
import {
  assertBatchCanBeCreated,
  assertBatchCanBeDeleted,
  carryOverRecords,
} from '../domain/batch';
import type { BatchFields, BatchStore } from './batch-port';

export class BatchService {
  constructor(private readonly store: BatchStore) {}

  async createBatch({ note }: Pick<BatchFields, 'note'>, actorId: string) {
    assertBatchCanBeCreated(await this.store.listStatuses());
    const records = carryOverRecords(await this.store.listLatestBatchRecords());
    return this.store.create(
      { note: note ?? null, status: BatchStatus.OPEN },
      records,
      actorId,
    );
  }

  async getAllBatches(
    { page, pageSize }: { page: number; pageSize: number },
    role: Role | null,
  ) {
    const { batches, totalItems } = await this.store.list(
      (page - 1) * pageSize,
      pageSize,
    );
    return {
      totalPages: Math.ceil(totalItems / pageSize),
      totalItems,
      batchList: batches.map(({ updatedAt, lastUpdate, ...batch }) =>
        role === Role.ADMIN ? { ...batch, updatedAt, lastUpdate } : batch,
      ),
    };
  }

  async deleteBatch(batchId: string) {
    assertBatchCanBeDeleted(await this.store.countFacilities(batchId));
    await this.store.delete(batchId);
  }

  async updateBatch(batchId: string, fields: BatchFields, actorId: string) {
    return this.store.update(batchId, fields, actorId);
  }
}
