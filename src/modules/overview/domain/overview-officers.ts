import { FacilityRecordStatus } from '../../../shared/domain/enums';
import { overviewDay } from './overview';

export type DayCount = { accountId: string; day: string; count: number };
export type ManagedStatusCount = {
  accountId: string;
  status: FacilityRecordStatus;
  count: number;
};
export type PeriodCounts = {
  day: number;
  week: number;
  month: number;
  range: number;
};
export type DayRange = { from: string; to: string };
export type OfficerStatsRow = {
  accountId: string;
  name: string;
  managed: { active: number; new: number; ended: number };
  registered: PeriodCounts;
  penalties: PeriodCounts;
};
export type OfficerStatsView = {
  day: string;
  batch: { id: string; name: string } | null;
  periods: Record<keyof PeriodCounts, { from: string; to: string }>;
  officers: OfficerStatsRow[];
};

export function officerPeriods(
  day: string,
  range?: DayRange,
): OfficerStatsView['periods'] {
  const weekday = (new Date(`${day}T00:00:00.000Z`).getUTCDay() + 6) % 7;
  const monthStart = `${day.slice(0, 7)}-01`;
  const nextMonth = new Date(`${monthStart}T00:00:00.000Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  return {
    day: { from: day, to: day },
    week: {
      from: overviewDay(day, -weekday),
      to: overviewDay(day, 6 - weekday),
    },
    month: {
      from: monthStart,
      to: overviewDay(nextMonth.toISOString().slice(0, 10), -1),
    },
    range: range ?? { from: day, to: day },
  };
}

export function officerRange(periods: OfficerStatsView['periods']) {
  const spans = Object.values(periods);
  return {
    from: spans.map(({ from }) => from).sort()[0],
    to: spans
      .map(({ to }) => to)
      .sort()
      .at(-1),
  };
}

function periodCounts(
  rows: DayCount[],
  accountId: string,
  periods: OfficerStatsView['periods'],
): PeriodCounts {
  const sum = ({ from, to }: { from: string; to: string }) =>
    rows
      .filter(
        (row) =>
          row.accountId === accountId && row.day >= from && row.day <= to,
      )
      .reduce((total, row) => total + row.count, 0);
  return {
    day: sum(periods.day),
    week: sum(periods.week),
    month: sum(periods.month),
    range: sum(periods.range),
  };
}

export function buildOfficerStats(input: {
  day: string;
  range?: DayRange;
  batch?: { id: string; name: string } | null;
  officers: { id: string; name: string }[];
  managed: ManagedStatusCount[];
  registered: DayCount[];
  penalties: DayCount[];
}): OfficerStatsView {
  const periods = officerPeriods(input.day, input.range);
  const managed = (accountId: string, status: FacilityRecordStatus) =>
    input.managed
      .filter((row) => row.accountId === accountId && row.status === status)
      .reduce((total, row) => total + row.count, 0);
  return {
    day: input.day,
    batch: input.batch ?? null,
    periods,
    officers: input.officers.map(({ id, name }) => ({
      accountId: id,
      name,
      managed: {
        active: managed(id, FacilityRecordStatus.ACTIVE),
        new: managed(id, FacilityRecordStatus.NEW),
        ended: managed(id, FacilityRecordStatus.ENDED),
      },
      registered: periodCounts(input.registered, id, periods),
      penalties: periodCounts(input.penalties, id, periods),
    })),
  };
}
