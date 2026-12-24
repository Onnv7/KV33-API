import {
  InspectionStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';

export type InspectionFacility = {
  id: string;
  name: string;
  streetName: string;
  neighborhood: string;
  ward: string;
};

export type StoredInspectionSchedule = {
  id: string;
  facility: InspectionFacility;
  type?: InspectionType;
  registrationNote: string | null;
  inspectionDate?: Date;
  inspectionDay: string | null;
  rescheduleCount: number;
  reported: boolean;
};

export function parseInspectionDay(value: string): string | null {
  const day = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day
    ? null
    : day;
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
  schedule: StoredInspectionSchedule,
  today: string,
): InspectionStatus | undefined {
  if (schedule.reported) return InspectionStatus.REPORTED;
  if (schedule.rescheduleCount >= 2) return InspectionStatus.RESCHEDULED;
  if (!schedule.inspectionDay) return undefined;
  if (schedule.inspectionDay === today) return InspectionStatus.DUE_TODAY;
  return schedule.inspectionDay > today
    ? InspectionStatus.UPCOMING
    : InspectionStatus.OVERDUE;
}
