import {
  Role,
  type FacilityStatus,
  InspectionStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';

import type { LastUpdate } from '../../../common/model/last-update';
export type InspectionFacility = {
  id: string;
  name: string;
  streetName: string;
  neighborhood: string;
  ward: string;
  pc07RecordCode: string | null;
};

export type Actor = { id: string; roles: string[] };
export type ScheduleState = {
  accountId: string;
  reported: boolean;
  hasPenalty: boolean;
};

export type ScheduleChange = {
  accountId?: string;
  facilityId?: string;
  day?: string;
  type?: InspectionType;
  note?: string;
};

export type ScheduleFailure = 'forbidden' | 'reported';
export function editFailure(
  s: ScheduleState,
  actor: Actor,
  change: ScheduleChange,
): ScheduleFailure | null {
  const admin = actor.roles.includes(Role.ADMIN);
  const moving =
    change.accountId !== undefined && change.accountId !== s.accountId;
  if (
    !admin &&
    (!actor.roles.includes(Role.INSPECTION_OFFICER) ||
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

export type ScheduleTiming = {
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
  facilityStatus: FacilityStatus;
  hasInsurance: boolean;
  guidelineCount: number;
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
  type?: InspectionType;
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

// Late reports are allowed; reporting a visit that has not happened is not.
export function resolveInspectedOn(
  requested: string | undefined,
  scheduled: string | null,
  today: string,
): string | null {
  const day = requested ?? scheduled ?? today;
  return day > today ? null : day;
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

export type ScheduleCounts = {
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
