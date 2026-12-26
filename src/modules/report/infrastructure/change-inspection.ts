import type { EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  inspectionToday,
  scheduleDay,
} from '../../inspection/infrastructure/inspection-clock';
import { lockTableColumns } from '../../table-column/infrastructure/table-column-lock';
import type { ReportState } from '../domain/report-rules';

export async function changeInspection(
  database: EntityManager,
  inspectionId: string,
  notFound: () => Error,
  write: (
    manager: EntityManager,
    inspection: InspectionEntity,
    state: ReportState,
  ) => Promise<void>,
  writesCustomValues = false,
) {
  await database.transaction('READ COMMITTED', async (manager) => {
    if (writesCustomValues)
      await lockTableColumns(manager, 'pessimistic_write');
    const relations = { account: true };
    const where = { id: inspectionId };
    const found = await manager.findOne(InspectionEntity, { where, relations });
    if (!found) throw notFound();
    await manager.findOne(AccountEntity, {
      where: { id: found.account.id },
      lock: { mode: 'pessimistic_write' },
    });
    const inspection = await manager.findOne(InspectionEntity, {
      where: { id: inspectionId, account: { id: found.account.id } },
      relations: {
        account: true,
        facility: true,
        penalty: true,
        inspectionRescheduleList: true,
      },
    });
    if (!inspection) throw notFound();
    const state: ReportState = {
      accountId: inspection.account.id,
      scheduledDay:
        inspection.inspectionRescheduleList
          .map(({ date }) => scheduleDay(date))
          .sort()
          .at(-1) ?? null,
      reportedDay: inspection.reportedAt
        ? inspectionToday(inspection.reportedAt)
        : null,
      hasPenalty: Boolean(inspection.penalty),
    };
    await write(manager, inspection, state);
  });
}
