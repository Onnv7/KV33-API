import { Role } from '../../../shared/domain/enums';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import type { ReportClock } from '../../report/domain/report-rules';

export type PenaltyFields = {
  shortcomingCount: number;
  violationCount: number;
  fineMillions: number;
  violationDescription?: string;
};

export type PenaltyInput = PenaltyFields & {
  customValues?: CustomValueChanges;
};

export type PenaltyState = {
  accountId: string;
  reportedDay: string | null;
  penaltyDay: string | null;
};

export type PenaltyFailure =
  'forbidden' | 'not-reported' | 'locked' | 'not-found' | 'invalid';

function validCount(value: number) {
  return Number.isInteger(value) && value > 0 && value <= 1_000_000;
}

export function penaltyFieldsFailure(fields: PenaltyFields): 'invalid' | null {
  if (!fields || typeof fields !== 'object') return 'invalid';
  const { shortcomingCount, violationCount, fineMillions } = fields;
  if (
    !validCount(shortcomingCount) ||
    !validCount(violationCount) ||
    !Number.isFinite(fineMillions) ||
    fineMillions <= 0 ||
    fineMillions > 999_999_999 ||
    Math.round(fineMillions * 1000) / 1000 !== fineMillions ||
    (fields.violationDescription !== undefined &&
      (typeof fields.violationDescription !== 'string' ||
        fields.violationDescription.trim().length > 2000))
  )
    return 'invalid';
  return null;
}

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
