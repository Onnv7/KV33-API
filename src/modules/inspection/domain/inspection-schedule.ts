import type {
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';
import { Role, InspectionStatus } from '../../../shared/domain/enums';

import type { LastUpdate } from '../../../shared/domain/last-update';
type InspectionFacility = {
  id: string;
  name: string;
  streetName: string | null;
  neighborhood: string | null;
  ward: string | null;
  pc07RecordCode: string | null;
};

export type Actor = { id: string; role: Role | null };
type ScheduleState = {
  accountId: string;
  reported: boolean;
  hasPenalty: boolean;
};

export type ScheduleChange = {
  accountId?: string;
  facilityId?: string;
  day?: string;
  typeId?: string;
  note?: string;
  scheduleValues?: CustomValueChanges;
};

type ScheduleFailure = 'forbidden' | 'reported';
export function editFailure(
  s: ScheduleState,
  actor: Actor,
  change: ScheduleChange,
): ScheduleFailure | null {
  const admin = actor.role === Role.ADMIN;
  const moving =
    change.accountId !== undefined && change.accountId !== s.accountId;
  if (
    !admin &&
    (actor.role !== Role.INSPECTION_OFFICER ||
      actor.id !== s.accountId ||
      moving)
  )
    return 'forbidden';
  if (s.reported && (!admin || moving || change.facilityId !== undefined))
    return 'reported';
  return null;
}

export function deleteFailure(
  s: ScheduleState,
  actor: Actor,
): ScheduleFailure | null {
  return (
    editFailure(s, actor, {}) ??
    (s.reported || s.hasPenalty ? 'reported' : null)
  );
}

type ScheduleTiming = {
  reportedDay: string | null;
  scheduledDay: string | null;
  postponed: boolean;
};

export function isLateReport({
  reportedDay,
  scheduledDay,
  postponed,
}: ScheduleTiming) {
  return (
    !postponed &&
    reportedDay !== null &&
    scheduledDay !== null &&
    reportedDay > scheduledDay
  );
}

export type InspectionResult = {
  inspectedOn: string | null;
  facilityStatus: { id: string; label: string } | null;
  note: string | null;
};

export type StoredInspectionSchedule = ScheduleState & {
  lastUpdate: LastUpdate;
  result: InspectionResult | null;
  officerName: string;
  reportedDay: string | null;
  postponed: boolean;
  id: string;
  facility: InspectionFacility;
  facilityValues: CustomValues | null;
  scheduleValues: CustomValues | null;
  type: { id: string; name: string };
  registrationNote: string | null;
  inspectionDate?: Date;
  inspectionDay: string | null;
};

export function parseInspectionDay(value: string): string | null {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
    ? value
    : null;
}

export function getInspectionStatus(
  schedule: Pick<
    StoredInspectionSchedule,
    'reported' | 'postponed' | 'inspectionDay'
  >,
  today: string,
): InspectionStatus | undefined {
  if (schedule.reported) return InspectionStatus.REPORTED;
  if (schedule.postponed) return InspectionStatus.RESCHEDULED;
  if (!schedule.inspectionDay) return undefined;
  if (schedule.inspectionDay === today) return InspectionStatus.DUE_TODAY;
  return schedule.inspectionDay > today
    ? InspectionStatus.UPCOMING
    : InspectionStatus.OVERDUE;
}

type ScheduleCounts = {
  registered: number;
  reported: number;
  overdue: number;
  rescheduled: number;
  late: number;
};

export type StatisticsRow = Pick<
  StoredInspectionSchedule,
  | 'accountId'
  | 'officerName'
  | 'reported'
  | 'reportedDay'
  | 'inspectionDay'
  | 'postponed'
>;
function emptyCounts(): ScheduleCounts {
  return { registered: 0, reported: 0, overdue: 0, rescheduled: 0, late: 0 };
}

export function scheduleStatistics(rows: StatisticsRow[], today: string) {
  const total = emptyCounts();
  const groups = new Map<
    string,
    ScheduleCounts & { accountId: string; officerName: string }
  >();
  for (const row of rows) {
    const { accountId, officerName } = row;
    const officer = groups.get(accountId) ?? {
      accountId,
      officerName,
      ...emptyCounts(),
    };
    groups.set(accountId, officer);
    const overdue =
      getInspectionStatus(row, today) === InspectionStatus.OVERDUE;
    const late = isLateReport({ ...row, scheduledDay: row.inspectionDay });
    for (const counts of [total, officer]) {
      counts.registered++;
      if (row.reported) counts.reported++;
      if (row.postponed) counts.rescheduled++;
      if (overdue) counts.overdue++;
      if (late) counts.late++;
    }
  }
  return { total, officers: [...groups.values()] };
}
