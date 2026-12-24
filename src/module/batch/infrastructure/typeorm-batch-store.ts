import { Injectable } from '@nestjs/common';
import { BatchRepository } from '../../../repository/batch.repository';
import type { BatchFields, BatchStore } from '../application/batch-port';
import { assertBatchCanBeUpdated, type Batch } from '../domain/batch';

function toBatch({ id, name, status, createdAt, updatedAt }: Batch): Batch {
  return { id, name, status, createdAt, updatedAt };
}

@Injectable()
export class TypeOrmBatchStore implements BatchStore {
  constructor(private readonly batches: BatchRepository) {}

  async listStatuses() {
    const batches = await this.batches.find();
    return batches?.map(({ status }) => status) ?? [];
  }

  async create(fields: BatchFields) {
    return toBatch(await this.batches.save(fields));
  }

  async list(skip: number, take: number) {
    const [batches, totalItems] = await this.batches.findAndCount({
      skip,
      take,
    });
    return { batches: batches.map(toBatch), totalItems };
  }

  async update(batchId: string, { name, status }: BatchFields) {
    const batch = await this.batches.findOne({ where: { id: batchId } });
    assertBatchCanBeUpdated(batch);
    batch.name = name;
    batch.status = status;
    return toBatch(await this.batches.save(batch));
  }

  async countFacilities(batchId: string) {
    const batch = await this.batches.findOne({
      where: { id: batchId },
      relations: { managementHistoryList: true },
    });
    return batch ? batch.managementHistoryList.length : null;
  }

  async delete(batchId: string) {
    await this.batches.delete({ id: batchId });
  }
}
