import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  parseInspectionDay,
  type Actor,
} from '../../inspection/domain/inspection-schedule';
import type { ReportClock } from '../../report/domain/report-rules';
import {
  builtinFields,
  normalizeBuiltinValues,
} from '../../table-column/domain/builtin-columns';
import {
  TableColumnError,
  type ColumnRules,
  type CustomValueChanges,
} from '../../table-column/domain/table-column';

export const outreachWriters = [
  Role.ADMIN,
  Role.INSPECTION_OFFICER,
  Role.FIREFIGHTING_OFFICER,
];
export const outreachReaders = [...outreachWriters, Role.LEADER, Role.DEPUTY];

export type OutreachFailure = 'forbidden' | 'locked' | 'not-found' | 'invalid';

export type OutreachInput = {
  day: string;
  officerId?: string;
  facilityId?: string | null;
  organisationName?: string;
  ward?: string | null;
  customValues?: CustomValueChanges;
};

export type OutreachState = { day: string; officerId: string | null };
export type OutreachOfficer = { role: Role | null; status: AccountStatus };

export function canReadOutreach(actor: Actor) {
  return actor.role !== null && outreachReaders.includes(actor.role);
}

export function canWriteOutreach(actor: Actor) {
  return actor.role !== null && outreachWriters.includes(actor.role);
}

export function editOutreachFailure(
  actor: Actor,
  row: OutreachState,
  { today, isOpen }: ReportClock,
): OutreachFailure | null {
  if (!canWriteOutreach(actor)) return 'forbidden';
  if (actor.role === Role.ADMIN) return null;
  if (row.officerId !== actor.id) return 'forbidden';
  return isOpen && row.day === today ? null : 'locked';
}

export function saveOutreachFailure(
  actor: Actor,
  input: Pick<OutreachInput, 'day' | 'officerId'>,
  row: OutreachState | null,
  clock: ReportClock,
): OutreachFailure | null {
  if (!canWriteOutreach(actor)) return 'forbidden';
  if (
    !input ||
    typeof input.day !== 'string' ||
    !parseInspectionDay(input.day) ||
    input.day > clock.today
  ) {
    return 'invalid';
  }
  if (actor.role === Role.ADMIN) {
    return input.officerId === undefined ||
      (typeof input.officerId === 'string' && input.officerId.trim())
      ? null
      : 'invalid';
  }
  if (input.officerId !== undefined && input.officerId !== actor.id)
    return 'forbidden';
  return (
    editOutreachFailure(
      actor,
      row ?? { day: input.day, officerId: actor.id },
      clock,
    ) ?? (input.day === clock.today ? null : 'locked')
  );
}

export function resolveOfficerId(
  actor: Actor,
  requested: string | undefined,
  row: OutreachState | null,
) {
  return actor.role === Role.ADMIN
    ? (requested ?? row?.officerId ?? actor.id)
    : actor.id;
}

export function validOutreachOfficer(officer: OutreachOfficer | null) {
  return (
    officer?.status === AccountStatus.ACTIVE &&
    officer.role !== null &&
    outreachWriters.includes(officer.role)
  );
}

export function normalizeOrganisation(
  organisationName: unknown,
  facilityName: string | null,
  rules: ColumnRules,
): string | null {
  if (facilityName !== null) return facilityName;
  try {
    return normalizeBuiltinValues(
      builtinFields('outreach', 'organisation', rules),
      {
        organisationName,
      },
    ).organisationName;
  } catch (error) {
    if (error instanceof TableColumnError) return null;
    throw error;
  }
}

export function normalizeWard(value: unknown): string | null | undefined {
  if (value == null) return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return Array.from(trimmed).length > 100 ? undefined : trimmed || null;
}
