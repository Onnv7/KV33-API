import { Role } from '../../../shared/domain/enums';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import type { ReportClock } from '../../report/domain/report-rules';

export type PenaltyInput = {
  customValues?: CustomValueChanges;
};

export type PenaltyState = {
  accountId: string;
  reportedDay: string | null;
  penaltyDay: string | null;
};

export type PenaltyFailure =
  'forbidden' | 'not-reported' | 'locked' | 'not-found' | 'invalid';

export function savePenaltyFailure(
  actor: Actor,
  state: PenaltyState,
  { today, isOpen }: ReportClock,
): PenaltyFailure | null {
  const admin = actor.role === Role.ADMIN;
  if (
    !admin &&
    (actor.role !== Role.INSPECTION_OFFICER || actor.id !== state.accountId)
  )
    return 'forbidden';
  if (state.reportedDay === null) return 'not-reported';
  if (
    !admin &&
    (!isOpen || (state.penaltyDay !== null && state.penaltyDay !== today))
  )
    return 'locked';
  return null;
}

export function deletePenaltyFailure(
  actor: Actor,
  state: PenaltyState,
  clock: ReportClock,
): PenaltyFailure | null {
  return (
    savePenaltyFailure(actor, state, clock) ??
    (state.penaltyDay === null ? 'not-found' : null)
  );
}
