import { IsNull, MoreThan, Not, type EntityManager } from 'typeorm';
import { FacilityStatus } from '../../../shared/domain/enums';
import { AccountEntity } from '../../../database/entities/account.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import {
  inspectionToday,
  scheduleDay,
} from '../../inspection/infrastructure/inspection-clock';
import { replaceAgencies } from './agency-queries';
import { ReportError, type ReportFields } from '../application/report-port';
import {
  deleteFailure,
  isValidVisitDay,
  postponeFailure,
  saveFailure,
  type ReportClock,
  type ReportFailure,
  type ReportState,
} from '../domain/report-rules';

async function changeInspection(
  database: EntityManager,
  inspectionId: string,
  check: (state: ReportState) => ReportFailure | null,
  write: (
    manager: EntityManager,
    inspection: InspectionEntity,
    state: ReportState,
  ) => Promise<void>,
) {
  await database.transaction('READ COMMITTED', async (manager) => {
    const relations = { account: true };
    const where = { id: inspectionId };
    const found = await manager.findOne(InspectionEntity, { where, relations });
    if (!found) throw new ReportError('not-found');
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
    if (!inspection) throw new ReportError('not-found');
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
    const failure = check(state);
    if (failure) throw new ReportError(failure);
    await write(manager, inspection, state);
  });
}

function lockFacility(manager: EntityManager, id: string) {
  return manager.findOneOrFail(FacilityEntity, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
}

function hasNewerVisit(
  manager: EntityManager,
  { id, facility }: InspectionEntity,
  day: string,
) {
  return manager.existsBy(InspectionEntity, {
    id: Not(id),
    facility: { id: facility.id },
    reportedAt: Not(IsNull()),
    inspectedOn: MoreThan(day),
  });
}

async function setFacilityStatus(
  manager: EntityManager,
  facility: FacilityEntity,
  status: FacilityStatus,
) {
  if (facility.facilityStatus === status) return;
  facility.facilityStatus = status;
  await manager.save(facility);
}

export function saveReport(
  database: EntityManager,
  actor: Actor,
  inspectionId: string,
  fields: ReportFields,
  clock: ReportClock,
) {
  return changeInspection(
    database,
    inspectionId,
    (state) =>
      saveFailure(actor, state, clock) ??
      (isValidVisitDay(fields.inspectedOn, state.scheduledDay, clock.today)
        ? null
        : 'invalid-date'),
    async (manager, inspection) => {
      const facility = await lockFacility(manager, inspection.facility.id);
      const now = new Date();
      await manager.update(InspectionEntity, inspectionId, {
        inspectedOn: fields.inspectedOn,
        facilityStatus: fields.facilityStatus,
        insuranceRequired: fields.insuranceRequired,
        hasInsurance: fields.hasInsurance,
        guidelineCount: fields.guidelineCount,
        note: fields.note ?? null,
        reportedAt: inspection.reportedAt ?? now,
        editedBy: { id: actor.id },
        updatedAt: now,
      });
      await replaceAgencies(
        manager,
        inspectionId,
        fields.coordinatingAgencyIds,
      );
      if (!(await hasNewerVisit(manager, inspection, fields.inspectedOn)))
        await setFacilityStatus(manager, facility, fields.facilityStatus);
    },
  );
}

export function setPostponed(
  database: EntityManager,
  actor: Actor,
  inspectionId: string,
  postponed: boolean,
  clock: ReportClock,
) {
  return changeInspection(
    database,
    inspectionId,
    (state) => postponeFailure(actor, state, clock),
    async (manager, inspection) => {
      const now = new Date();
      await manager.update(InspectionEntity, inspectionId, {
        postponedAt: postponed ? (inspection.postponedAt ?? now) : null,
        editedBy: { id: actor.id },
        updatedAt: now,
      });
    },
  );
}

export function removeReport(
  database: EntityManager,
  actor: Actor,
  inspectionId: string,
  withPenalty: boolean,
  clock: ReportClock,
) {
  return changeInspection(
    database,
    inspectionId,
    (state) => deleteFailure(actor, state, clock, withPenalty),
    async (manager, inspection) => {
      const facility = await lockFacility(manager, inspection.facility.id);
      const { penalty, inspectedOn, facilityStatus } = inspection;
      await manager.update(InspectionEntity, inspectionId, {
        reportedAt: null,
        inspectedOn: null,
        facilityStatus: FacilityStatus.ACTIVE,
        insuranceRequired: null,
        hasInsurance: null,
        guidelineCount: null,
        note: null,
        penalty: null,
        editedBy: { id: actor.id },
        updatedAt: new Date(),
      });
      await replaceAgencies(manager, inspectionId, []);
      if (penalty) await manager.delete(PenaltyEntity, penalty.id);

      const decidedStatus =
        facility.facilityStatus === facilityStatus &&
        !(await hasNewerVisit(manager, inspection, inspectedOn ?? ''));
      if (!decidedStatus) return;
      const previous = await manager.findOne(InspectionEntity, {
        where: {
          facility: { id: facility.id },
          reportedAt: Not(IsNull()),
          inspectedOn: Not(IsNull()),
        },
        order: { inspectedOn: 'DESC', reportedAt: 'DESC' },
      });
      if (previous?.facilityStatus)
        await setFacilityStatus(manager, facility, previous.facilityStatus);
    },
  );
}
