import { In, type EntityManager } from 'typeorm';
import {
  applyCustomValues,
  customColumn,
} from '../../table-column/infrastructure/apply-custom-values';
import {
  columnRows,
  lockTableColumns,
} from '../../table-column/infrastructure/table-column-lock';
import {
  TableColumnError,
  type CustomValues,
} from '../../table-column/domain/table-column';
import { AccountStatus } from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';

import { InspectionEntity } from '../../../database/entities/inspection.entity';

import { InspectionRepository } from './inspection.repository';
import { type Actor } from '../domain/inspection-schedule';
import { type ImportCommand } from '../application/inspection-port';

import {
  planImport,
  type ImportEntry,
  type ImportError,
  type ScheduleKey,
} from '../domain/inspection-import';

import {
  facilityManagers,
  newSchedule,
  officerRole,
  latestSchedule,
  visibleTypeIds,
} from './inspection-schedule-persistence';
async function importValues(manager: EntityManager, entries: ImportEntry[]) {
  await lockTableColumns(manager, 'pessimistic_write');
  const unique = (await columnRows(manager, 'schedule').getMany())
    .map(customColumn)
    .filter((column) => column.rules.unique && !column.hidden);
  const seen = new Set<string>();
  const values: (CustomValues | null)[] = [];
  const invalid: ImportError[] = [];
  for (const [index, entry] of entries.entries()) {
    try {
      const merged = await applyCustomValues(
        manager,
        'schedule',
        null,
        null,
        entry.scheduleValues ?? {},
        undefined,
        undefined,
        true,
      );
      values.push(merged);
      for (const column of unique) {
        const value = merged?.[column.id];
        if (value === undefined) continue;
        const key = JSON.stringify([column.id, value]);
        if (seen.has(key))
          throw new TableColumnError('duplicate-value', column.label);
        seen.add(key);
      }
    } catch (error) {
      if (!(error instanceof TableColumnError)) throw error;
      invalid.push({ index, reason: 'invalid-values', column: error.label });
    }
  }
  return { values, invalid };
}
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
      ...new Set([
        actor.id,
        ...Array.from(managers.values()).flat(),
        ...entries.flatMap((e) => (e.accountId ? [e.accountId] : [])),
      ]),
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
    const { values, invalid } = await importValues(manager, entries);
    const planned = new Set(errors.map(({ index }) => index));
    errors.push(...invalid.filter(({ index }) => !planned.has(index)));
    errors.sort((a, b) => a.index - b.index);
    if (dryRun || errors.length) return { created: 0, errors };
    const repository = manager.getRepository(InspectionEntity);
    await repository.save(
      schedules.map((s, index) =>
        repository.create({
          ...newSchedule(actor.id, s),
          scheduleValues: values[index],
        }),
      ),
    );
    return { created: schedules.length, errors };
  });
}
