import { Injectable } from '@nestjs/common';
import { lastUpdateOf } from '../../../common/model/last-update';
import { Not } from 'typeorm';
import { BatchRepository } from '../../../repository/batch.repository';
import type { BatchFields, BatchStore } from '../application/batch-port';
import {
  assertBatchCanBeUpdated,
  type Batch,
  type FacilityRecord,
} from '../domain/batch';

function toBatch({ id, name, status, createdAt, updatedAt }: Batch): Batch {
  return { id, name, status, createdAt, updatedAt };
}

@Injectable()
export class TypeOrmBatchStore implements BatchStore {
  constructor(private readonly batches: BatchRepository) {}

  nameExists(name: string, exceptBatchId?: string) {
    return this.batches.existsBy({
      name,
      ...(exceptBatchId && { id: Not(exceptBatchId) }),
    });
  }

  async listStatuses() {
    const batches = await this.batches.find();
    return batches?.map(({ status }) => status) ?? [];
  }

  async listLatestBatchRecords() {
    const [latest] = await this.batches.find({
      order: { createdAt: 'DESC' },
      take: 1,
      relations: { managementHistoryList: { facility: true, account: true } },
    });
    return (latest?.managementHistoryList ?? [])
      .filter(({ facility }) => facility && !facility.isDeleted)
      .map(({ facility, account, facilityRecordStatus }) => ({
        facilityId: facility.id,
        officerId: account?.id ?? null,
        status: facilityRecordStatus,
      }));
  }

  async create(
    fields: BatchFields,
    records: FacilityRecord[],
    actorId: string,
  ) {
    // The relation cascades, so batch and records share one transaction.
    return toBatch(
      await this.batches.save({
        ...fields,
        editedBy: { id: actorId },
        managementHistoryList: records.map(
          ({ facilityId, officerId, status }) => ({
            facility: { id: facilityId },
            account: officerId ? { id: officerId } : null,
            facilityRecordStatus: status,
          }),
        ),
      }),
    );
  }

  async list(skip: number, take: number) {
    const [batches, totalItems] = await this.batches.findAndCount({
      order: { createdAt: 'DESC', id: 'ASC' },
      relations: { editedBy: { profile: true } },
      skip,
      take,
    });
    const counts = await this.batches.countFacilities(
      batches.map(({ id }) => id),
    );
    return {
      batches: batches.map((batch) => ({
        ...toBatch(batch),
        lastUpdate: lastUpdateOf(batch),
        facilityCount: counts.get(batch.id) ?? 0,
      })),
      totalItems,
    };
  }

  async update(
    batchId: string,
    { name, status }: BatchFields,
    actorId: string,
  ) {
    const batch = await this.batches.findOne({ where: { id: batchId } });
    assertBatchCanBeUpdated(batch);
    batch.name = name;
    batch.status = status;
    Object.assign(batch, { editedBy: { id: actorId }, updatedAt: new Date() });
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
