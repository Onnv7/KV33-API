import type { EntityManager } from 'typeorm';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { PenaltyEntity } from '../../../database/entities/penalty.entity';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import { inspectionToday } from '../../inspection/infrastructure/inspection-clock';
import type { ReportClock } from '../../report/domain/report-rules';
import { facilitySourceSnapshot } from '../../report/infrastructure/facility-source-snapshot';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { PenaltyError } from '../application/penalty-port';
import {
  deletePenaltyFailure,
  savePenaltyFailure,
  type PenaltyInput,
} from '../domain/penalty-rules';

function penaltyState(
  inspection: InspectionEntity,
  reportedDay: string | null,
) {
  return {
    accountId: inspection.account.id,
    reportedDay,
    penaltyDay: inspection.penalty
      ? inspectionToday(inspection.penalty.reportedAt)
      : null,
  };
}

export async function writePenalty(
  manager: EntityManager,
  actor: Actor,
  inspection: InspectionEntity,
  reportedDay: string | null,
  fields: PenaltyInput,
  clock: ReportClock,
  now: Date,
) {
  if (!fields || typeof fields !== 'object') throw new PenaltyError('invalid');
  const failure = savePenaltyFailure(
    actor,
    penaltyState(inspection, reportedDay),
    clock,
  );
  if (failure) throw new PenaltyError(failure);

  const values = {
    customValues: await applyCustomValues(
      manager,
      'penalty',
      inspection.penalty?.id ?? null,
      inspection.penalty?.customValues ?? null,
      fields.customValues ?? {},
    ),
    sourceSnapshot: await facilitySourceSnapshot(
      manager,
      inspection.facility.id,
      await visibleColumns(manager, 'penalty', true),
    ),
    editedBy: { id: actor.id },
    updatedAt: now,
  };
  if (inspection.penalty) {
    await manager.update(PenaltyEntity, inspection.penalty.id, values);
    return;
  }

  const penalty = await manager.save(PenaltyEntity, {
    ...values,
    reportedAt: now,
    reportedBy: { id: actor.id },
  });
  await manager.update(InspectionEntity, inspection.id, {
    penalty: { id: penalty.id },
  });
}

export async function removePenalty(
  manager: EntityManager,
  actor: Actor,
  inspection: InspectionEntity,
  reportedDay: string | null,
  clock: ReportClock,
) {
  const failure = deletePenaltyFailure(
    actor,
    penaltyState(inspection, reportedDay),
    clock,
  );
  if (failure) throw new PenaltyError(failure);
  if (!inspection.penalty) throw new PenaltyError('not-found');
  await manager.update(InspectionEntity, inspection.id, { penalty: null });
  await manager.delete(PenaltyEntity, inspection.penalty.id);
}
