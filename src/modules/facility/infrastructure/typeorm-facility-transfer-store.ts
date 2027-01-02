import { Injectable } from '@nestjs/common';
import {
  DataSource,
  In,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import {
  FacilityTransferEntity,
  FacilityTransferItemEntity,
} from '../../../database/entities/facility-transfer.entity';
import { ManagementHistoryEntity } from '../../../database/entities/management-history.entity';
import { AccountStatus, BatchStatus, Role } from '../../../shared/domain/enums';
import { fullName } from '../../../shared/domain/last-update';
import type {
  FacilityTransferStore,
  NewTransfer,
  TransferRecord,
} from '../application/facility-transfer-service';
import {
  appliesImmediately,
  assertTransferAction,
  assertTransferOwners,
  decidedStatus,
  FacilityTransferError,
  groupByOwner,
  type TransferAction,
  type TransferActor,
} from '../domain/facility-transfer';

const relations = {
  batch: true,
  fromAccount: { profile: true },
  toAccount: { profile: true },
  createdBy: { profile: true },
  decidedBy: { profile: true },
  items: true,
} as const;

function record(transfer: FacilityTransferEntity): TransferRecord {
  return {
    id: transfer.id,
    batchName: transfer.batch.name,
    status: transfer.status,
    fromAccountId: transfer.fromAccountId,
    fromName: fullName(transfer.fromAccount) ?? '',
    toAccountId: transfer.toAccountId,
    toName: fullName(transfer.toAccount) ?? '',
    createdByName: fullName(transfer.createdBy) ?? '',
    note: transfer.note,
    createdAt: transfer.createdAt,
    decidedAt: transfer.decidedAt,
    decidedByName: transfer.decidedBy ? fullName(transfer.decidedBy) : null,
    facilities: transfer.items
      .map(({ facilityId, facilityName }) => ({
        id: facilityId,
        name: facilityName,
      }))
      .sort((left, right) => left.name.localeCompare(right.name, 'vi')),
  };
}

async function openBatch(manager: EntityManager) {
  const batch = await manager.findOne(BatchEntity, {
    where: { status: BatchStatus.OPEN },
    lock: { mode: 'pessimistic_read' },
  });
  if (!batch) throw new FacilityTransferError('conflict');
  return batch;
}

async function lockedOwners(
  manager: EntityManager,
  batchId: string,
  facilityIds: readonly string[],
) {
  const histories = await manager.find(ManagementHistoryEntity, {
    where: { batch: { id: batchId }, facility: { id: In(facilityIds) } },
    relations: { account: true, facility: true },
    lock: { mode: 'pessimistic_write', tables: ['management_history'] },
  });
  const owners = new Map<string, string>();
  for (const history of histories) {
    if (owners.has(history.facility.id))
      throw new FacilityTransferError('conflict');
    owners.set(history.facility.id, history.account.id);
  }
  return owners;
}

async function moveFacilities(
  manager: EntityManager,
  batchId: string,
  facilityIds: readonly string[],
  toAccountId: string,
) {
  await manager
    .createQueryBuilder()
    .update(ManagementHistoryEntity)
    .set({ account: { id: toAccountId } })
    .where('batch_id = :batchId', { batchId })
    .andWhere('facility_id IN (:...facilityIds)', { facilityIds })
    .execute();
}

@Injectable()
export class TypeOrmFacilityTransferStore implements FacilityTransferStore {
  constructor(private readonly dataSource: DataSource) {}

  async create(actor: TransferActor, input: NewTransfer) {
    const ids = await this.dataSource.transaction(async (manager) => {
      const batch = await openBatch(manager);
      const target = await manager.findOne(AccountEntity, {
        where: {
          id: input.toAccountId,
          status: AccountStatus.ACTIVE,
          role: { name: Role.INSPECTION_OFFICER },
        },
      });
      if (!target) throw new FacilityTransferError('invalid');
      const owners = await lockedOwners(manager, batch.id, input.facilityIds);
      assertTransferOwners(actor, owners, input.facilityIds, target.id);
      const pending = await manager.count(FacilityTransferItemEntity, {
        where: {
          facilityId: In(input.facilityIds),
          transfer: { status: 'PENDING', batchId: batch.id },
        },
      });
      if (pending) throw new FacilityTransferError('conflict');
      const names = new Map(
        (
          await manager.find(FacilityEntity, {
            select: { id: true, name: true },
            where: { id: In(input.facilityIds) },
          })
        ).map(({ id, name }) => [id, name]),
      );
      const immediate = appliesImmediately(actor);
      const created: string[] = [];
      for (const [fromAccountId, facilityIds] of groupByOwner(
        owners,
        input.facilityIds,
      )) {
        const transfer = manager.create(FacilityTransferEntity, {
          batchId: batch.id,
          fromAccountId,
          toAccountId: target.id,
          createdById: actor.id,
          note: input.note,
          status: immediate ? 'ACCEPTED' : 'PENDING',
          decidedById: immediate ? actor.id : null,
          decidedAt: immediate ? new Date() : null,
          items: facilityIds.map((facilityId) =>
            manager.create(FacilityTransferItemEntity, {
              facilityId,
              facilityName: names.get(facilityId) ?? '',
            }),
          ),
        });
        created.push((await manager.save(transfer)).id);
        if (immediate)
          await moveFacilities(manager, batch.id, facilityIds, target.id);
      }
      return created;
    });
    return this.records(ids);
  }

  async decide(actor: TransferActor, id: string, action: TransferAction) {
    await this.dataSource.transaction(async (manager) => {
      const transfer = await manager.findOne(FacilityTransferEntity, {
        where: { id },
        relations: { items: true },
        lock: { mode: 'pessimistic_write', tables: ['facility_transfer'] },
      });
      if (!transfer) throw new FacilityTransferError('not-found');
      assertTransferAction(actor, transfer, action);
      if (action === 'accept') {
        const batch = await openBatch(manager);
        if (batch.id !== transfer.batchId)
          throw new FacilityTransferError('conflict');
        const facilityIds = transfer.items.map(({ facilityId }) => facilityId);
        const owners = await lockedOwners(manager, batch.id, facilityIds);
        if (
          facilityIds.some(
            (facilityId) => owners.get(facilityId) !== transfer.fromAccountId,
          )
        )
          throw new FacilityTransferError('conflict');
        await moveFacilities(
          manager,
          batch.id,
          facilityIds,
          transfer.toAccountId,
        );
      }
      await manager.update(
        FacilityTransferEntity,
        { id },
        {
          status: decidedStatus(action),
          decidedById: actor.id,
          decidedAt: new Date(),
        },
      );
    });
    const [transfer] = await this.records([id]);
    return transfer;
  }

  async list(actor: TransferActor) {
    const mine: FindOptionsWhere<FacilityTransferEntity>[] =
      actor.role === Role.ADMIN
        ? [{}]
        : [{ fromAccountId: actor.id }, { toAccountId: actor.id }];
    const pending = await this.dataSource
      .getRepository(FacilityTransferEntity)
      .find({
        where: mine.map((where): FindOptionsWhere<FacilityTransferEntity> => ({
          ...where,
          status: 'PENDING',
        })),
        relations,
        order: { createdAt: 'DESC' },
      });
    const recent = await this.dataSource
      .getRepository(FacilityTransferEntity)
      .find({
        where: mine.map((where): FindOptionsWhere<FacilityTransferEntity> => ({
          ...where,
          status: In(['ACCEPTED', 'REJECTED', 'CANCELLED']),
        })),
        relations,
        order: { decidedAt: 'DESC' },
        take: 20,
      });
    return [...pending, ...recent].map(record);
  }

  async officers() {
    const accounts = await this.dataSource.getRepository(AccountEntity).find({
      where: {
        status: AccountStatus.ACTIVE,
        role: { name: Role.INSPECTION_OFFICER },
      },
      relations: { profile: true },
      order: { profile: { lastName: 'ASC', firstName: 'ASC' } },
    });
    return accounts.map((account) => ({
      id: account.id,
      fullName: fullName(account) || account.username,
    }));
  }

  private async records(ids: string[]) {
    if (!ids.length) return [];
    const transfers = await this.dataSource
      .getRepository(FacilityTransferEntity)
      .find({
        where: { id: In(ids) },
        relations,
      });
    return transfers.map(record);
  }
}
