import { Injectable } from '@nestjs/common';
import { lastUpdateOf } from '../../../shared/domain/last-update';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { BatchRepository } from './batch.repository';
import type { BatchFields, BatchStore } from '../application/batch-port';
import {
  assertBatchCanBeUpdated,
  type Batch,
  type FacilityRecord,
} from '../domain/batch';

function toBatch({
  id,
  name,
  number,
  note,
  status,
  createdAt,
  updatedAt,
}: Batch): Batch {
  return { id, name, number, note, status, createdAt, updatedAt };
}

@Injectable()
export class TypeOrmBatchStore implements BatchStore {
  constructor(private readonly batches: BatchRepository) {}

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
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.batches.manager.transaction(async (manager) => {
          const batches = manager.getRepository(BatchEntity);
          const number = ((await batches.maximum('number', {})) ?? 0) + 1;
          return toBatch(
            await batches.save({
              ...fields,
              note: fields.note ?? null,
              number,
              name: `Đợt ${number}`,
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
        });
      } catch (error) {
        if (
          attempt !== 0 ||
          (error as { code?: string }).code !== 'ER_DUP_ENTRY'
        )
          throw error;
      }
    }
  }

  async list(skip: number, take: number) {
    const [batches, totalItems] = await this.batches.findAndCount({
      order: { number: 'DESC', createdAt: 'DESC', id: 'ASC' },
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
    { note, status }: BatchFields,
    actorId: string,
  ) {
    const batch = await this.batches.findOne({ where: { id: batchId } });
    assertBatchCanBeUpdated(batch);
    if (note !== undefined) batch.note = note;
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
