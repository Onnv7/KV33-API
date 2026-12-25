import { Role } from '../../../shared/domain/enums';
import {
  parseInspectionDay,
  type Actor,
} from '../../inspection/domain/inspection-schedule';

export type ReportFailure =
  | 'not-found'
  | 'forbidden'
  | 'locked'
  | 'not-due'
  | 'has-result'
  | 'has-penalty'
  | 'agency-not-found'
  | 'duplicate-agency'
  | 'invalid-date'
  | 'invalid';

export type ReportState = {
  accountId: string;
  scheduledDay: string | null;
  reportedDay: string | null;
  hasPenalty: boolean;
};

export type ReportClock = { today: string; isOpen: boolean };

function accessFailure(
  actor: Actor,
  state: ReportState,
  { today, isOpen }: ReportClock,
): ReportFailure | null {
  if (actor.role === Role.ADMIN) return null;
  if (actor.role !== Role.INSPECTION_OFFICER || actor.id !== state.accountId)
    return 'forbidden';
  const sentEarlier = state.reportedDay !== null && state.reportedDay !== today;
  return isOpen && !sentEarlier ? null : 'locked';
}

function isNotDue({ scheduledDay }: ReportState, today: string) {
  return scheduledDay !== null && scheduledDay > today;
}

export function saveFailure(
  actor: Actor,
  state: ReportState,
  clock: ReportClock,
): ReportFailure | null {
  return (
    accessFailure(actor, state, clock) ??
    (isNotDue(state, clock.today) ? 'not-due' : null)
  );
}

export function postponeFailure(
  actor: Actor,
  state: ReportState,
  clock: ReportClock,
): ReportFailure | null {
  const failure = saveFailure(actor, state, clock);
  if (failure === 'forbidden') return failure;
  return state.reportedDay !== null ? 'has-result' : failure;
}

export function deleteFailure(
  actor: Actor,
  state: ReportState,
  clock: ReportClock,
  withPenalty: boolean,
): ReportFailure | null {
  const failure = accessFailure(actor, state, clock);
  if (failure) return failure;
  if (state.reportedDay === null) return 'not-found';
  const canRemovePenalty = actor.role === Role.ADMIN && withPenalty;
  return state.hasPenalty && !canRemovePenalty ? 'has-penalty' : null;
}

export function isValidVisitDay(
  day: string,
  scheduledDay: string | null,
  today: string,
) {
  return (
    parseInspectionDay(day) !== null &&
    day <= today &&
    (scheduledDay === null || day >= scheduledDay)
  );
}
