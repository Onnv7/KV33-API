import { IsNull, MoreThan, Not, type EntityManager } from 'typeorm';
import { FacilityStatus } from '../../../shared/domain/enums';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import { changeInspection } from './change-inspection';
import { writePenalty } from '../../penalty/infrastructure/penalty-persistence';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { replaceAgencies } from './agency-queries';
import { ReportError, type ReportFields } from '../application/report-port';
import {
  deleteFailure,
  postponeFailure,
  saveFailure,
  type ReportClock,
  type ReportFailure,
} from '../domain/report-rules';

function assertReportAllowed(failure: ReportFailure | null) {
  if (failure) throw new ReportError(failure);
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
    () => new ReportError('not-found'),
    async (manager, inspection, state) => {
      assertReportAllowed(saveFailure(actor, state, clock));
      const { scheduledDay, reportedDay } = state;
      const inspectedOn =
        inspection.inspectedOn ??
        (inspection.postponedAt ? clock.today : (scheduledDay ?? clock.today));
      const facility = await lockFacility(manager, inspection.facility.id);
      const now = new Date();
      await manager.update(InspectionEntity, inspectionId, {
        inspectedOn,
        facilityStatus: fields.facilityStatus,
        insuranceRequired: fields.insuranceRequired,
        hasInsurance: fields.hasInsurance,
        guidelineCount: fields.guidelineCount,
        note: fields.note ?? null,
        customValues: await applyCustomValues(
          manager,
          'report',
          inspectionId,
          inspection.customValues,
          fields.customValues,
        ),
        reportedAt: inspection.reportedAt ?? now,
        editedBy: { id: actor.id },
        updatedAt: now,
      });
      if (fields.penalty !== undefined)
        await writePenalty(
          manager,
          actor,
          inspection,
          reportedDay ?? clock.today,
          fields.penalty,
          clock,
          now,
        );
      await replaceAgencies(
        manager,
        inspectionId,
        fields.coordinatingAgencyIds,
      );
      if (!(await hasNewerVisit(manager, inspection, inspectedOn)))
        await setFacilityStatus(manager, facility, fields.facilityStatus);
    },
    fields.customValues !== undefined ||
      fields.penalty?.customValues !== undefined,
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
    () => new ReportError('not-found'),
    async (manager, inspection, state) => {
      assertReportAllowed(postponeFailure(actor, state, clock));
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
    () => new ReportError('not-found'),
    async (manager, inspection, state) => {
      assertReportAllowed(deleteFailure(actor, state, clock, withPenalty));
      const facility = await lockFacility(manager, inspection.facility.id);
      const { penalty, inspectedOn, facilityStatus } = inspection;
      await manager.update(InspectionEntity, inspectionId, {
        reportedAt: null,
        customValues: null,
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
