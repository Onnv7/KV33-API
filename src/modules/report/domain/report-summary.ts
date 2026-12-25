import {
  CoordinatingAgency,
  FacilityStatus,
  InspectionType,
} from '../../../shared/domain/enums';

type Officer = { officerId: string; officerName: string };
export type ReportGroup = Officer & {
  type: InspectionType | null;
  group: 1 | 2 | null;
  facilityStatus: FacilityStatus | null;
  coordinatingAgency: CoordinatingAgency | null;
  visits: number;
  late: number;
  guidelines: number;
  insuranceRequired: number;
  insuranceBought: number;
  insuranceMissing: number;
};
export type ScheduleGroup = Officer & { postponed: number; pending: number };

function zeroCounts<K extends string>(keys: K[]) {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
}

function officerCounts(officerId: string, officerName: string) {
  return {
    officerId,
    officerName,
    visits: 0,
    late: 0,
    guidelines: 0,
    postponed: 0,
    pending: 0,
  };
}

export function summarizeReports(
  reports: ReportGroup[],
  schedules: ScheduleGroup[],
) {
  const totals = {
    visits: 0,
    periodic: 0,
    unscheduled: 0,
    group1: 0,
    group2: 0,
    guidelines: 0,
    insuranceRequired: 0,
    insuranceBought: 0,
    insuranceMissing: 0,
    late: 0,
    postponed: 0,
    pending: 0,
    byFacilityStatus: zeroCounts(Object.values(FacilityStatus)),
    byAgency: zeroCounts(Object.values(CoordinatingAgency)),
  };
  const officers = new Map<string, ReturnType<typeof officerCounts>>();
  function findOfficer({ officerId, officerName }: Officer) {
    const existing = officers.get(officerId);
    if (existing) return existing;
    const officer = officerCounts(officerId, officerName);
    officers.set(officerId, officer);
    return officer;
  }

  for (const row of reports) {
    const officer = findOfficer(row);
    const {
      visits,
      late,
      guidelines,
      type,
      group,
      facilityStatus,
      coordinatingAgency,
    } = row;
    officer.visits += visits;
    officer.late += late;
    officer.guidelines += guidelines;
    totals.visits += visits;
    totals.late += late;
    totals.guidelines += guidelines;
    totals.insuranceRequired += row.insuranceRequired;
    totals.insuranceBought += row.insuranceBought;
    totals.insuranceMissing += row.insuranceMissing;
    if (type === InspectionType.PERIODIC) totals.periodic += visits;
    if (type === InspectionType.UNSCHEDULED) totals.unscheduled += visits;
    if (group === 1) totals.group1 += visits;
    if (group === 2) totals.group2 += visits;
    if (facilityStatus !== null)
      totals.byFacilityStatus[facilityStatus] += visits;
    if (coordinatingAgency !== null)
      totals.byAgency[coordinatingAgency] += visits;
  }

  for (const row of schedules) {
    const officer = findOfficer(row);
    officer.postponed += row.postponed;
    officer.pending += row.pending;
    totals.postponed += row.postponed;
    totals.pending += row.pending;
  }

  return {
    ...totals,
    officers: [...officers.values()].sort(
      (a, b) =>
        a.officerName.localeCompare(b.officerName, 'vi') ||
        a.officerId.localeCompare(b.officerId),
    ),
  };
}
