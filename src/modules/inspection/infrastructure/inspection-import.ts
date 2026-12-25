import { In } from 'typeorm';
import { AccountStatus } from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';

import { InspectionEntity } from '../../../database/entities/inspection.entity';

import { InspectionRepository } from './inspection.repository';
import { type Actor } from '../domain/inspection-schedule';
import { type ImportCommand } from '../application/inspection-port';

import { planImport, type ScheduleKey } from '../domain/inspection-import';

import {
  facilityManagers,
  newSchedule,
  officerRole,
  latestSchedule,
  visibleTypeIds,
} from './inspection-schedule-persistence';
export async function importSchedules(
  inspections: InspectionRepository,
  actor: Actor,
  { dryRun, entries }: ImportCommand,
) {
  // The first read discovers owners. See concurrent registrations committed
  // while waiting for their account locks in the subsequent duplicate query.
  return inspections.manager.transaction('READ COMMITTED', async (manager) => {
    const facilityIds = [...new Set(entries.map((e) => e.facilityId))];
    const managers = await facilityManagers(manager, facilityIds);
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
      where: { id: In(activeIds), role: officerRole },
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
      await visibleTypeIds(
        manager,
        entries.map(({ typeId }) => typeId),
      ),
      existing,
    );
    if (dryRun || errors.length) return { created: 0, errors };
    const repository = manager.getRepository(InspectionEntity);
    await repository.save(
      schedules.map((s) => repository.create(newSchedule(actor.id, s))),
    );
    return { created: schedules.length, errors };
  });
}
