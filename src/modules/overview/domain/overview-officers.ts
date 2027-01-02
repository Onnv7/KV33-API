import { FacilityRecordStatus } from '../../../shared/domain/enums';

export type DayCount = { accountId: string; day: string; count: number };
export type PenaltyDayCount = DayCount & { amount: number };
export type ManagedStatusCount = {
  accountId: string;
  status: FacilityRecordStatus;
  count: number;
};
export type DayRange = { from: string; to: string };
export type OfficerStatsRow = {
  accountId: string;
  name: string;
  managed: { active: number; new: number; ended: number };
  inspected: number;
  penalties: number;
  penaltyAmount: number;
};
export type OfficerStatsView = DayRange & {
  batch: { id: string; name: string } | null;
  officers: OfficerStatsRow[];
};

export const maxRangeDays = 366;

export function isValidRange({ from, to }: DayRange) {
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return days >= 0 && days <= maxRangeDays;
}

function countFor(rows: { accountId: string; count: number }[], id: string) {
  return rows
    .filter((row) => row.accountId === id)
    .reduce((total, row) => total + row.count, 0);
}

export function buildOfficerStats(input: {
  range: DayRange;
  batch: { id: string; name: string } | null;
  officers: { id: string; name: string }[];
  managed: ManagedStatusCount[];
  inspected: DayCount[];
  penalties: PenaltyDayCount[];
}): OfficerStatsView {
  const managed = (accountId: string, status: FacilityRecordStatus) =>
    countFor(
      input.managed.filter((row) => row.status === status),
      accountId,
    );
  return {
    ...input.range,
    batch: input.batch,
    officers: input.officers.map(({ id, name }) => ({
      accountId: id,
      name,
      managed: {
        active: managed(id, FacilityRecordStatus.ACTIVE),
        new: managed(id, FacilityRecordStatus.NEW),
        ended: managed(id, FacilityRecordStatus.ENDED),
      },
      inspected: countFor(input.inspected, id),
      penalties: countFor(input.penalties, id),
      penaltyAmount: input.penalties
        .filter((row) => row.accountId === id)
        .reduce((total, row) => total + row.amount, 0),
    })),
  };
}
