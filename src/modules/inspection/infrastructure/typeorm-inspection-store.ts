import { Injectable } from '@nestjs/common';
import { In, IsNull, MoreThan, Not, type EntityManager } from 'typeorm';
import {
  Role,
  AccountStatus,
  BatchStatus,
} from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';
import { BatchEntity } from '../../../database/entities/batch.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionRescheduleEntity } from '../../../database/entities/inspection-reschedule.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { InspectionRepository } from './inspection.repository';
import {
  type Actor,
  type ScheduleChange,
  editFailure,
  deleteFailure,
  resolveInspectedOn,
} from '../domain/inspection-schedule';
import {
  InspectionError,
  type ImportCommand,
  type InspectionListQuery,
  type StatisticsQuery,
  type InspectionReport,
  type InspectionStore,
  type RegistrationCommand,
} from '../application/inspection-port';
import { inspectionDay, scheduleDay } from './inspection-clock';

import { fullName, lastUpdateOf } from '../../../shared/domain/last-update';
import { planImport, type ScheduleKey } from '../domain/inspection-import';

const officerRole = { name: Role.INSPECTION_OFFICER };
const latestSchedule =
  'schedule.date = (SELECT MAX(d.date) FROM inspection_reschedule d WHERE d.inspection_id = inspection.id)';

@Injectable()
export class TypeOrmInspectionStore implements InspectionStore {
  constructor(
    private readonly inspections: InspectionRepository,
    private readonly batches: BatchRepository,
  ) {}

  async findRegistrationBatch() {
    const batch = await this.batches.findOpenBatch();
    return batch ? { id: batch.id, name: batch.name } : null;
  }

  async statistics(query: StatisticsQuery) {
    const inspections = await this.inspections.getScheduleStatistics(query);
    return inspections.map((inspection) =>
      statisticsRow(inspection, latestDate(inspection)),
    );
  }

  async officers() {
    const accounts = await this.inspections.manager.find(AccountEntity, {
      where: {
        status: AccountStatus.ACTIVE,
        roles: officerRole,
      },
      relations: { profile: true },
      select: { id: true, profile: { firstName: true, lastName: true } },
      order: { profile: { lastName: 'ASC', firstName: 'ASC' } },
    });
    return accounts.map((account) => ({
      id: account.id,
      fullName: fullName(account) ?? '',
    }));
  }

  async list(query: InspectionListQuery, today: string) {
    const [inspections, totalItems] =
      await this.inspections.getInspectionScheduleList(query, today);
    const schedules = inspections.map((inspection) => {
      const { id, name, streetName, neighborhood, ward } = inspection.facility;
      const latest = latestDate(inspection);
      return {
        id: inspection.id,
        facility: {
          id,
          name,
          streetName,
          neighborhood,
          ward,
          pc07RecordCode: inspection.facility.pc07RecordCode ?? null,
        },
        lastUpdate: lastUpdateOf(inspection),
        result: inspection.reportedAt
          ? {
              inspectedOn: inspection.inspectedOn ?? null,
              facilityStatus: inspection.facilityStatus,
              hasInsurance: inspection.hasInsurance ?? false,
              guidelineCount: inspection.guidelineCount ?? 0,
              note: inspection.note ?? null,
            }
          : null,
        type: inspection.type,
        registrationNote: inspection.registrationNote ?? null,
        inspectionDate: latest,
        ...statisticsRow(inspection, latest),
        hasPenalty: Boolean(inspection.penalty),
      };
    });
    return { schedules, totalItems };
  }

  private async facilityManagers(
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

  private async checkFacilities(
    manager: EntityManager,
    facilityIds: string[],
    accountId: string,
    admin: boolean,
  ) {
    const managers = await this.facilityManagers(manager, facilityIds);
    for (const id of facilityIds) {
      const owners = managers.get(id);
      if (!owners) throw new InspectionError('facility-unavailable');
      if (!admin && !owners.includes(accountId))
        throw new InspectionError('unmanaged');
    }
  }

  private async checkOfficer(manager: EntityManager, account: AccountEntity) {
    if (
      account.status !== AccountStatus.ACTIVE ||
      !(await manager.exists(AccountEntity, {
        where: { id: account.id, roles: officerRole },
      }))
    )
      throw new InspectionError('invalid');
  }

  private async checkDuplicate(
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

  async importSchedules(actor: Actor, { dryRun, entries }: ImportCommand) {
    // The first read discovers owners. See concurrent registrations committed
    // while waiting for their account locks in the subsequent duplicate query.
    return this.inspections.manager.transaction(
      'READ COMMITTED',
      async (manager) => {
        const facilityIds = [...new Set(entries.map((e) => e.facilityId))];
        const managers = await this.facilityManagers(manager, facilityIds);
        const ids = [
          ...new Set([actor.id, ...Array.from(managers.values()).flat()]),
        ].sort();
        const accounts = await manager.find(AccountEntity, {
          where: { id: In(ids) },
          select: { id: true, status: true },
          order: { id: 'ASC' },
          lock: { mode: 'pessimistic_write' },
        });
        const activeIds = accounts
          .filter((a) => a.status === AccountStatus.ACTIVE)
          .map((a) => a.id);
        const officers = await manager.find(AccountEntity, {
          where: { id: In(activeIds), roles: officerRole },
          select: { id: true },
        });
        const existing = await manager
          .getRepository(InspectionEntity)
          .createQueryBuilder('inspection')
          .innerJoin('inspection.inspectionRescheduleList', 'schedule')
          .select('inspection.account', 'accountId')
          .addSelect('inspection.facility', 'facilityId')
          .addSelect("DATE_FORMAT(schedule.date, '%Y-%m-%d')", 'day')
          .where('inspection.account IN (:...ids)', { ids })
          .andWhere('inspection.facility IN (:...facilityIds)', { facilityIds })
          .andWhere(latestSchedule)
          .getRawMany<ScheduleKey>();
        const { errors, schedules } = planImport(
          actor,
          entries,
          managers,
          new Set(officers.map((o) => o.id)),
          existing,
        );
        if (dryRun || errors.length) return { created: 0, errors };
        const repository = manager.getRepository(InspectionEntity);
        await repository.save(
          schedules.map((s) => repository.create(newSchedule(actor.id, s))),
        );
        return { created: schedules.length, errors };
      },
    );
  }

  async register({
    actorId,
    admin,
    accountId,
    type,
    entries,
  }: RegistrationCommand) {
    await this.inspections.manager.transaction(async (manager) => {
      const account = await this.lockAccount(manager, accountId);
      await this.checkOfficer(manager, account);
      await this.checkFacilities(
        manager,
        [...new Set(entries.map((e) => e.facilityId))],
        accountId,
        admin,
      );
      const repository = manager.getRepository(InspectionEntity);
      for (const { facilityId, day, note } of entries) {
        await this.checkDuplicate(manager, accountId, facilityId, day);
        await repository.save(
          repository.create(
            newSchedule(actorId, { accountId, facilityId, type, day, note }),
          ),
        );
      }
    });
  }

  updateSchedule(actor: Actor, id: string, change: ScheduleChange) {
    return this.mutateSchedule(actor, id, change);
  }

  deleteSchedule(actor: Actor, id: string) {
    return this.mutateSchedule(actor, id, null);
  }

  private async mutateSchedule(
    actor: Actor,
    id: string,
    change: ScheduleChange | null,
  ) {
    // Discover the owner outside the transaction so MySQL's first consistent
    // read inside it sees reports committed while waiting for the lock.
    const initial = await this.inspections.findOne({
      where: { id },
      relations: { account: true },
      select: { id: true, account: { id: true } },
    });
    if (!initial) throw new InspectionError('inspection-not-found');
    const owner = initial.account.id;
    const target = change?.accountId ?? owner;
    if (
      !actor.roles.includes(Role.ADMIN) &&
      (owner !== actor.id || target !== owner)
    )
      throw new InspectionError('schedule-forbidden');
    await this.inspections.manager.transaction(async (manager) => {
      const accounts = new Map<string, AccountEntity>();
      for (const key of [...new Set([owner, target])].sort()) {
        accounts.set(key, await this.lockAccount(manager, key));
      }
      const inspection = await manager.findOne(InspectionEntity, {
        where: { id },
        relations: {
          account: true,
          facility: true,
          penalty: true,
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
        await this.checkOfficer(manager, account);
        await this.checkFacilities(
          manager,
          [facilityId],
          target,
          actor.roles.includes(Role.ADMIN),
        );
      }
      const latest = inspection.inspectionRescheduleList.sort(
        (a, b) => b.date.getTime() - a.date.getTime(),
      )[0];
      if (!latest) throw new InspectionError('invalid-date');
      const previous = scheduleDay(latest.date);
      const day = change.day ?? previous;
      if (day !== previous || moved || target !== owner) {
        await this.checkDuplicate(manager, target, facilityId, day, id);
      }
      if (day !== previous) {
        await manager.update(InspectionRescheduleEntity, latest.id, {
          date: new Date(day + 'T00:00:00'),
        });
      }
      const fields = {
        editedBy: { id: actor.id },
        updatedAt: new Date(),
        ...(target !== owner && { account: { id: target } }),
        ...(moved && { facility: { id: facilityId } }),
        ...(change.type !== undefined && { type: change.type }),
        ...(change.note !== undefined && {
          registrationNote: change.note.trim(),
        }),
      };
      await manager.update(InspectionEntity, id, fields);
    });
  }

  async saveReport(
    actorId: string,
    {
      accountId,
      inspectionId,
      inspectedOn: requestedDay,
      hasInsurance,
      facilityStatus,
      guidelineCount,
      note,
    }: InspectionReport,
    today: string,
  ) {
    await this.inspections.manager.transaction(async (manager) => {
      await this.lockActiveAccount(manager, accountId);
      const inspection = await manager.findOne(InspectionEntity, {
        where: { id: inspectionId, account: { id: accountId } },
        relations: { facility: true, inspectionRescheduleList: true },
      });
      if (!inspection) throw new InspectionError('inspection-not-found');

      const scheduled = inspection.inspectionRescheduleList
        .map(({ date }) => scheduleDay(date))
        .sort()
        .at(-1);
      const inspectedOn = resolveInspectedOn(
        requestedDay ?? inspection.inspectedOn,
        scheduled ?? null,
        today,
      );
      if (!inspectedOn) throw new InspectionError('invalid-date');

      // Serialize reports for one facility so the newest visit decides its status.
      const facility = await manager.findOne(FacilityEntity, {
        where: { id: inspection.facility.id },
        lock: { mode: 'pessimistic_write' },
      });
      await manager.update(
        InspectionEntity,
        { id: inspectionId },
        {
          hasInsurance,
          facilityStatus,
          guidelineCount,
          note,
          inspectedOn,
          editedBy: { id: actorId },
          updatedAt: new Date(),
          reportedAt: inspection.reportedAt ?? new Date(),
        },
      );
      const newerVisit = await manager.existsBy(InspectionEntity, {
        id: Not(inspectionId),
        facility: { id: facility.id },
        reportedAt: Not(IsNull()),
        inspectedOn: MoreThan(inspectedOn),
      });
      if (!newerVisit && facility.facilityStatus !== facilityStatus) {
        facility.facilityStatus = facilityStatus;
        await manager.save(facility);
      }
    });
  }

  private async lockAccount(manager: EntityManager, accountId: string) {
    const account = await manager.findOne(AccountEntity, {
      where: { id: accountId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!account) throw new InspectionError('account-not-found');
    return account;
  }

  private async lockActiveAccount(manager: EntityManager, accountId: string) {
    const account = await this.lockAccount(manager, accountId);
    if (account.status !== AccountStatus.ACTIVE) {
      throw new InspectionError('account-inactive');
    }
    return account;
  }
}

function newSchedule(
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

function latestDate(inspection: InspectionEntity) {
  const dates = inspection.inspectionRescheduleList.map((entry) => entry.date);
  const latest = dates.reduce<Date | undefined>(
    (latest, date) => (!latest || date > latest ? date : latest),
    undefined,
  );
  return latest;
}

function statisticsRow(inspection: InspectionEntity, latest: Date | undefined) {
  return {
    inspectionDay: latest ? scheduleDay(latest) : null,
    accountId: inspection.account.id,
    officerName: fullName(inspection.account) ?? '',
    postponed: Boolean(inspection.postponedAt),
    reportedDay: inspection.reportedAt
      ? inspectionDay(inspection.reportedAt)
      : null,
    reported: Boolean(inspection.reportedAt),
  };
}
