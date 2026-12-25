import { In, type EntityManager } from 'typeorm';
import { Role, AccountStatus, BatchStatus } from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';

import { InspectionEntity } from '../../../database/entities/inspection.entity';

import { InspectionError } from '../application/inspection-port';

import { type ScheduleKey } from '../domain/inspection-import';

export const officerRole = { name: Role.INSPECTION_OFFICER };
export const latestSchedule =
  'schedule.date = (SELECT MAX(d.date) FROM inspection_reschedule d WHERE d.inspection_id = inspection.id)';

export async function facilityManagers(
  manager: EntityManager,
  facilityIds: string[],
) {
  const batch = await manager.findOne(BatchEntity, {
    where: { status: BatchStatus.OPEN },
    lock: { mode: 'pessimistic_read' },
  });
  if (!batch) throw new InspectionError('batch-closed');
  const facilities = await manager.find(FacilityEntity, {
    where: {
      id: In(facilityIds),
      isDeleted: false,
      managementHistoryList: { batch: { id: batch.id } },
    },
    relations: { managementHistoryList: { batch: true, account: true } },
    select: {
      id: true,
      managementHistoryList: {
        id: true,
        batch: { id: true },
        account: { id: true },
      },
    },
  });
  return new Map(
    facilities.map((f) => [
      f.id,
      f.managementHistoryList.flatMap((h) =>
        h.batch.id === batch.id && h.account ? [h.account.id] : [],
      ),
    ]),
  );
}

export async function lockAccount(manager: EntityManager, accountId: string) {
  const account = await manager.findOne(AccountEntity, {
    where: { id: accountId },
    lock: { mode: 'pessimistic_write' },
  });
  if (!account) throw new InspectionError('account-not-found');
  return account;
}

export async function lockActiveAccount(
  manager: EntityManager,
  accountId: string,
) {
  const account = await lockAccount(manager, accountId);
  if (account.status !== AccountStatus.ACTIVE) {
    throw new InspectionError('account-inactive');
  }
  return account;
}
export function newSchedule(
  actorId: string,
  {
    accountId,
    facilityId,
    type,
    day,
    note,
  }: ScheduleKey & Pick<InspectionEntity, 'type' | 'note'>,
) {
  return {
    account: { id: accountId },
    editedBy: { id: actorId },
    facility: { id: facilityId },
    type,
    registrationNote: note,
    inspectionRescheduleList: [{ date: new Date(day + 'T00:00:00') }],
  };
}
