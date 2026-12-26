import {
  addSums,
  emptySums,
  type SumColumn,
} from '../../table-column/domain/sum-columns';
import { FacilityStatus } from '../../../shared/domain/enums';

export type InsuranceTotals = {
  required: number;
  bought: number;
  missing: number;
};

type Officer = { officerId: string; officerName: string };
export type ReportGroup = Officer & {
  group: 1 | 2 | null;
  facilityStatus: FacilityStatus | null;
  visits: number;
  late: number;
  sums: Record<string, number>;
  insurance: InsuranceTotals | null;
};
export type CatalogVisits = { id: string; name: string; visits: number };
export type DayVisits = {
  day: string;
  visits: number;
  late: number;
  sums: Record<string, number>;
};
export type ScheduleGroup = Officer & { postponed: number; pending: number };

function zeroCounts<K extends string>(keys: K[]) {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
}

function officerCounts(
  officerId: string,
  officerName: string,
  sumColumns: SumColumn[],
) {
  return {
    officerId,
    officerName,
    visits: 0,
    late: 0,
    sums: emptySums(sumColumns),
    postponed: 0,
    pending: 0,
  };
}

export function summarizeReports(
  reports: ReportGroup[],
  schedules: ScheduleGroup[],
  byType: CatalogVisits[],
  byDay: DayVisits[],
  sumColumns: SumColumn[],
  insuranceAvailable: boolean,
) {
  const totals = {
    visits: 0,
    group1: 0,
    group2: 0,
    sums: emptySums(sumColumns),
    insurance: insuranceAvailable
      ? { required: 0, bought: 0, missing: 0 }
      : null,
    late: 0,
    postponed: 0,
    pending: 0,
    byFacilityStatus: zeroCounts(Object.values(FacilityStatus)),
    byType,
    byDay,
    sumColumns,
  };
  const officers = new Map<string, ReturnType<typeof officerCounts>>();
  function findOfficer({ officerId, officerName }: Officer) {
    const existing = officers.get(officerId);
    if (existing) return existing;
    const officer = officerCounts(officerId, officerName, sumColumns);
    officers.set(officerId, officer);
    return officer;
  }

  for (const row of reports) {
    const officer = findOfficer(row);
    const { visits, late, sums, group, facilityStatus } = row;
    officer.visits += visits;
    officer.late += late;
    addSums(officer.sums, sums);
    totals.visits += visits;
    totals.late += late;
    addSums(totals.sums, sums);
    if (totals.insurance && row.insurance) {
      totals.insurance.required += row.insurance.required;
      totals.insurance.bought += row.insurance.bought;
      totals.insurance.missing += row.insurance.missing;
    }
    if (group === 1) totals.group1 += visits;
    if (group === 2) totals.group2 += visits;
    if (facilityStatus !== null)
      totals.byFacilityStatus[facilityStatus] += visits;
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
