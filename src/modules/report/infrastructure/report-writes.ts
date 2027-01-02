import { In, IsNull, MoreThan, Not, type EntityManager } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import { changeInspection } from './change-inspection';
import { facilitySourceSnapshot } from './facility-source-snapshot';
import { captureFacilitySnapshot } from './facility-report-snapshot';
import { writePenalty } from '../../penalty/infrastructure/penalty-persistence';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import {
  appendix2Column,
  facilityStatusColumn,
  reportAppendix2,
} from '../../table-column/domain/facility-status';
import type { CustomValues } from '../../table-column/domain/table-column';
import { reportFacilityStatus } from '../domain/report-facility-status';
import { reportCustomChanges } from '../domain/report-custom-values';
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

async function setFacilityValues(
  manager: EntityManager,
  facility: FacilityEntity,
  patch: CustomValues,
) {
  if (
    Object.entries(patch).every(
      ([id, value]) => (facility.customValues?.[id] ?? null) === value,
    )
  )
    return;
  facility.customValues = await applyCustomValues(
    manager,
    'facility',
    facility.id,
    facility.customValues,
    {},
    undefined,
    {
      isOptional: () => true,
      finalize: (_columns, values) => ({ ...values, ...patch }),
    },
    true,
  );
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
      const facilityColumns = await visibleColumns(manager, 'facility');
      const column = facilityStatusColumn(facilityColumns);
      const group = appendix2Column(facilityColumns);
      const appendix2 = reportAppendix2(
        group,
        fields.appendix2,
        inspection.appendix2 ?? null,
        group ? facility.customValues?.[group.id] : undefined,
      );
      if (appendix2 === undefined) throw new ReportError('invalid');
      const status = reportFacilityStatus(
        column,
        fields.facilityStatus,
        inspection.facilityStatus ?? null,
        Boolean(inspection.reportedAt),
      );
      if (status === undefined) throw new ReportError('invalid');
      const now = new Date();
      const recorded: CustomValues = {
        ...(column && status !== null ? { [column.id]: status } : {}),
        ...(group && appendix2 !== null ? { [group.id]: appendix2 } : {}),
      };
      const snapshot =
        inspection.facilitySnapshot ??
        (await captureFacilitySnapshot(manager, facility.id));
      await manager.update(InspectionEntity, inspectionId, {
        inspectedOn,
        facilityStatus: status,
        appendix2,
        facilitySnapshot: snapshot && {
          ...snapshot,
          values: { ...snapshot.values, ...recorded },
        },
        insuranceRequired: fields.insuranceRequired,
        note: fields.note ?? null,
        customValues: await applyCustomValues(
          manager,
          'report',
          inspectionId,
          inspection.customValues,
          fields.customValues === undefined ? {} : fields.customValues,
          (columns, changes) =>
            reportCustomChanges(columns, fields.insuranceRequired, changes),
        ),
        sourceSnapshot: await facilitySourceSnapshot(
          manager,
          facility.id,
          await visibleColumns(manager, 'report', true),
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
      if (
        fields.updateFacility &&
        Object.keys(recorded).length &&
        !(await hasNewerVisit(manager, inspection, inspectedOn))
      )
        await setFacilityValues(manager, facility, recorded);
    },
    true,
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
      const column = facilityStatusColumn(
        await visibleColumns(manager, 'facility'),
      );
      const { penalty, inspectedOn, facilityStatus } = inspection;
      await manager.update(InspectionEntity, inspectionId, {
        reportedAt: null,
        customValues: null,
        inspectedOn: null,
        facilityStatus: null,
        appendix2: null,
        facilitySnapshot: null,
        insuranceRequired: null,
        note: null,
        penalty: null,
        editedBy: { id: actor.id },
        updatedAt: new Date(),
      });
      if (penalty) await manager.delete(PenaltyEntity, penalty.id);

      const decidedStatus =
        column &&
        facilityStatus !== null &&
        (facility.customValues?.[column.id] ?? null) === facilityStatus &&
        !(await hasNewerVisit(manager, inspection, inspectedOn ?? ''));
      if (!decidedStatus) return;
      const previous = await manager.findOne(InspectionEntity, {
        where: {
          facility: { id: facility.id },
          reportedAt: Not(IsNull()),
          inspectedOn: Not(IsNull()),
          facilityStatus: In(column.options.map(({ id }) => id)),
        },
        order: { inspectedOn: 'DESC', reportedAt: 'DESC' },
      });
      if (previous?.facilityStatus)
        await setFacilityValues(manager, facility, {
          [column.id]: previous.facilityStatus,
        });
    },
    true,
  );
}
