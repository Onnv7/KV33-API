import { type EntityManager } from 'typeorm';
import { Role, AccountStatus } from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';

import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';

import { InspectionRepository } from './inspection.repository';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import {
  type Actor,
  type ScheduleChange,
  editFailure,
  deleteFailure,
} from '../domain/inspection-schedule';
import {
  InspectionError,
  type InspectionFailure,
  type RegistrationCommand,
} from '../application/inspection-port';
import { scheduleDay } from './inspection-clock';

import {
  lockAccount,
  facilityManagers,
  newSchedule,
  officerRole,
  latestSchedule,
  visibleTypeIds,
} from './inspection-schedule-persistence';
export function scheduleWrites(inspections: InspectionRepository) {
  async function checkFacilities(
    manager: EntityManager,
    facilityIds: string[],
    accountId: string,
    admin: boolean,
    denied: InspectionFailure = 'unmanaged',
  ) {
    const managers = await facilityManagers(manager, facilityIds);
    for (const id of facilityIds) {
      const owners = managers.get(id);
      if (!owners) throw new InspectionError('facility-unavailable');
      if (!admin && !owners.includes(accountId))
        throw new InspectionError(denied);
    }
  }

  async function checkOfficer(manager: EntityManager, account: AccountEntity) {
    if (
      account.status !== AccountStatus.ACTIVE ||
      !(await manager.exists(AccountEntity, {
        where: { id: account.id, role: officerRole },
      }))
    )
      throw new InspectionError('invalid');
  }

  async function checkType(manager: EntityManager, typeId: string) {
    if (!(await visibleTypeIds(manager, [typeId])).has(typeId))
      throw new InspectionError('type-unavailable');
  }

  async function checkDuplicate(
    manager: EntityManager,
    accountId: string,
    facilityId: string,
    day: string,
    exclude?: string,
  ) {
    const query = manager
      .getRepository(InspectionEntity)
      .createQueryBuilder('inspection')
      .innerJoin('inspection.inspectionRescheduleList', 'schedule')
      .where('inspection.account = :accountId', { accountId })
      .andWhere('inspection.facility = :facilityId', { facilityId })
      .andWhere(latestSchedule)
      .andWhere('DATE(schedule.date) = :day', { day });
    if (exclude) query.andWhere('inspection.id <> :exclude', { exclude });
    if (await query.getExists()) throw new InspectionError('duplicate');
  }

  async function register({
    actorId,
    admin,
    accountId,
    typeId,
    entries,
  }: RegistrationCommand) {
    await inspections.manager.transaction(async (manager) => {
      const account = await manager.findOne(AccountEntity, {
        where: { id: accountId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!account) throw new InspectionError('invalid');
      await checkOfficer(manager, account);
      await checkFacilities(
        manager,
        [...new Set(entries.map((e) => e.facilityId))],
        accountId,
        admin,
        'schedule-forbidden',
      );
      await checkType(manager, typeId);
      const repository = manager.getRepository(InspectionEntity);
      for (const { facilityId, day, note, scheduleValues } of entries) {
        await checkDuplicate(manager, accountId, facilityId, day);
        await repository.save(
          repository.create({
            ...newSchedule(actorId, {
              accountId,
              facilityId,
              typeId,
              day,
              note,
            }),
            scheduleValues: await applyCustomValues(
              manager,
              'schedule',
              null,
              null,
              scheduleValues ?? {},
            ),
          }),
        );
      }
    });
  }

  function updateSchedule(actor: Actor, id: string, change: ScheduleChange) {
    return mutateSchedule(actor, id, change);
  }

  function deleteSchedule(actor: Actor, id: string) {
    return mutateSchedule(actor, id, null);
  }

  async function mutateSchedule(
    actor: Actor,
    id: string,
    change: ScheduleChange | null,
  ) {
    // Discover the owner outside the transaction so MySQL's first consistent
    // read inside it sees reports committed while waiting for the lock.
    const initial = await inspections.findOne({
      where: { id },
      relations: { account: true },
      select: { id: true, account: { id: true } },
    });
    if (!initial) throw new InspectionError('inspection-not-found');
    const owner = initial.account.id;
    const target = change?.accountId ?? owner;
    if (actor.role !== Role.ADMIN && (owner !== actor.id || target !== owner))
      throw new InspectionError('schedule-forbidden');
    await inspections.manager.transaction(async (manager) => {
      const accounts = new Map<string, AccountEntity>();
      for (const key of [...new Set([owner, target])].sort()) {
        accounts.set(key, await lockAccount(manager, key));
      }
      const inspection = await manager.findOne(InspectionEntity, {
        where: { id },
        relations: {
          account: true,
          facility: true,
          penalty: true,
          type: true,
          inspectionRescheduleList: true,
        },
      });
      if (!inspection) throw new InspectionError('inspection-not-found');
      if (inspection.account.id !== owner)
        throw new InspectionError('schedule-forbidden');
      const state = {
        accountId: owner,
        reported: Boolean(inspection.reportedAt),
        hasPenalty: Boolean(inspection.penalty),
      };
      const facilityId = change?.facilityId ?? inspection.facility.id;
      const moved = facilityId !== inspection.facility.id;
      const failure = change
        ? editFailure(state, actor, {
            ...change,
            facilityId: moved ? facilityId : undefined,
          })
        : deleteFailure(state, actor);
      if (failure)
        throw new InspectionError(
          failure === 'forbidden' ? 'schedule-forbidden' : failure,
        );
      if (!change) {
        await manager.delete(InspectionRescheduleEntity, {
          inspection: { id },
        });
        await manager.delete(InspectionEntity, id);
        return;
      }
      const account = accounts.get(target);
      if (!account) throw new InspectionError('invalid');
      if (moved || target !== owner) {
        await checkOfficer(manager, account);
        await checkFacilities(
          manager,
          [facilityId],
          target,
          actor.role === Role.ADMIN,
        );
      }
      if (change.typeId !== undefined && change.typeId !== inspection.type.id)
        await checkType(manager, change.typeId);
      const latest = inspection.inspectionRescheduleList.sort(
        (a, b) => b.date.getTime() - a.date.getTime(),
      )[0];
      if (!latest) throw new InspectionError('invalid-date');
      const previous = scheduleDay(latest.date);
      const day = change.day ?? previous;
      if (day !== previous || moved || target !== owner) {
        await checkDuplicate(manager, target, facilityId, day, id);
      }
      if (day !== previous) {
        await manager.update(InspectionRescheduleEntity, latest.id, {
          date: new Date(day + 'T00:00:00'),
        });
      }
      const fields = {
        ...(change.scheduleValues !== undefined && {
          scheduleValues: await applyCustomValues(
            manager,
            'schedule',
            id,
            inspection.scheduleValues,
            change.scheduleValues,
          ),
        }),
        editedBy: { id: actor.id },
        updatedAt: new Date(),
        ...(target !== owner && { account: { id: target } }),
        ...(moved && { facility: { id: facilityId } }),
        ...(change.typeId !== undefined && { type: { id: change.typeId } }),
        ...(change.note !== undefined && {
          registrationNote: change.note.trim(),
        }),
      };
      await manager.update(InspectionEntity, id, fields);
    });
  }

  return { register, updateSchedule, deleteSchedule };
}
