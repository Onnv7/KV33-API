import { isDeepStrictEqual } from 'node:util';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  parseInspectionDay,
  type Actor,
} from '../../inspection/domain/inspection-schedule';
import type { ReportClock } from '../../report/domain/report-rules';
import type {
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';

export const figuresWriters = [Role.ADMIN, Role.INSPECTION_OFFICER];
export const figuresReaders = [...figuresWriters, Role.LEADER, Role.DEPUTY];

export type FiguresFailure = 'forbidden' | 'locked' | 'invalid';
export type FiguresOfficer = { role: Role | null; status: AccountStatus };
export type FiguresInput = {
  rows: { officerId: string; customValues: CustomValueChanges }[];
  removed: string[];
};

export function canReadFigures(actor: Actor) {
  return actor.role !== null && figuresReaders.includes(actor.role);
}

export function canWriteFigures(actor: Actor) {
  return actor.role !== null && figuresWriters.includes(actor.role);
}

export function validFiguresDay(day: unknown, today: string): day is string {
  return typeof day === 'string' && !!parseInspectionDay(day) && day <= today;
}

export function figuresWriteFailure(
  actor: Actor,
  day: unknown,
  clock: ReportClock,
  officerId: string | null = actor.id,
): FiguresFailure | null {
  if (!validFiguresDay(day, clock.today)) return 'invalid';
  if (!canWriteFigures(actor)) return 'forbidden';
  if (actor.role === Role.ADMIN) return null;
  if (officerId !== actor.id) return 'forbidden';
  return day === clock.today && clock.isOpen ? null : 'locked';
}

export function validFiguresOfficer(officer: FiguresOfficer | null) {
  return (
    officer?.status === AccountStatus.ACTIVE &&
    officer.role !== null &&
    figuresWriters.includes(officer.role)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function validOfficerId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 36 &&
    value.trim() === value
  );
}

export function figuresBatchFailure(
  actor: Actor,
  day: unknown,
  clock: ReportClock,
  input: unknown,
): FiguresFailure | null {
  if (!validFiguresDay(day, clock.today)) return 'invalid';
  if (!canWriteFigures(actor)) return 'forbidden';
  if (
    !isRecord(input) ||
    !Array.isArray(input.rows) ||
    !Array.isArray(input.removed)
  ) {
    return 'invalid';
  }
  const rows: unknown[] = input.rows;
  const removed: unknown[] = input.removed;
  const officerIds: string[] = [];
  for (const row of rows) {
    if (
      !isRecord(row) ||
      !validOfficerId(row.officerId) ||
      !isRecord(row.customValues)
    ) {
      return 'invalid';
    }
    officerIds.push(row.officerId);
  }
  for (const officerId of removed) {
    if (!validOfficerId(officerId)) return 'invalid';
    officerIds.push(officerId);
  }
  if (
    new Set(officerIds.map((id) => id.toLowerCase())).size !== officerIds.length
  ) {
    return 'invalid';
  }
  if (actor.role !== Role.ADMIN && officerIds.some((id) => id !== actor.id)) {
    return 'forbidden';
  }
  return figuresWriteFailure(actor, day, clock);
}

export function keptGeneratedKeys(
  previous:
    | { customValues: CustomValues | null; generatedKeys: string[] | null }
    | undefined,
  values: CustomValues,
) {
  return (previous?.generatedKeys ?? []).filter((key) => {
    const value: unknown = values[key];
    return (
      value !== undefined &&
      value !== null &&
      value !== '' &&
      isDeepStrictEqual(previous?.customValues?.[key], value)
    );
  });
}
