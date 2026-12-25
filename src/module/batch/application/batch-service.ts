import { Role, BatchStatus } from '../../../common/constant/enum.constant';
import {
  assertBatchCanBeCreated,
  assertBatchCanBeDeleted,
  BatchError,
  carryOverRecords,
} from '../domain/batch';
import type { BatchFields, BatchStore } from './batch-port';

export class BatchService {
  constructor(private readonly store: BatchStore) {}

  async createBatch({ name }: Pick<BatchFields, 'name'>, actorId: string) {
    assertBatchCanBeCreated(await this.store.listStatuses());
    await this.assertNameIsFree(name);
    const records = carryOverRecords(await this.store.listLatestBatchRecords());
    return this.store.create(
      { name, status: BatchStatus.OPEN },
      records,
      actorId,
    );
  }

  async getAllBatches(
    { page, pageSize }: { page: number; pageSize: number },
    roles: string[],
  ) {
    const { batches, totalItems } = await this.store.list(
      (page - 1) * pageSize,
      pageSize,
    );
    return {
      totalPages: Math.ceil(totalItems / pageSize),
      totalItems,
      batchList: batches.map(({ updatedAt, lastUpdate, ...batch }) =>
        roles.includes(Role.ADMIN)
          ? { ...batch, updatedAt, lastUpdate }
          : batch,
      ),
    };
  }

  async deleteBatch(batchId: string) {
    assertBatchCanBeDeleted(await this.store.countFacilities(batchId));
    await this.store.delete(batchId);
  }

  async updateBatch(batchId: string, fields: BatchFields, actorId: string) {
    await this.assertNameIsFree(fields.name, batchId);
    return this.store.update(batchId, fields, actorId);
  }

  private async assertNameIsFree(name: string, exceptBatchId?: string) {
    if (await this.store.nameExists(name, exceptBatchId)) {
      throw new BatchError('batch-name-exists');
    }
  }
}
