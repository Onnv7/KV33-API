import { IsNull, MoreThan, Not } from 'typeorm';

import { FacilityEntity } from '../../../database/entities/facility.entity';

import { InspectionEntity } from '../../../database/entities/inspection.entity';

import { InspectionRepository } from './inspection.repository';
import { resolveInspectedOn } from '../domain/inspection-schedule';
import {
  InspectionError,
  type InspectionReport,
} from '../application/inspection-port';
import { scheduleDay } from './inspection-clock';

import { lockActiveAccount } from './inspection-schedule-persistence';
export async function saveReport(
  inspections: InspectionRepository,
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
  await inspections.manager.transaction(async (manager) => {
    await lockActiveAccount(manager, accountId);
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
