import { InspectionStatus, Role } from '../../../shared/domain/enums';
import { getInspectionStatus } from '../../inspection/domain/inspection-schedule';

export type OverviewSchedule = {
  id: string;
  accountId: string;
  officerName: string;
  facilityName: string;
  address: string | null;
  inspectionDay: string;
  reported: boolean;
  reportedDay: string | null;
  postponed: boolean;
};
export type OverviewInput = {
  today: string;
  batch: { id: string; name: string } | null;
  reportWindow: unknown;
  officers: { id: string; name: string }[];
  managed: { accountId: string; count: number }[];
  schedules: OverviewSchedule[];
  reportedDays: { accountId: string; day: string; count: number }[];
  figuresAccounts: string[];
  outreach: { accountId: string; today: number; month: number }[];
  penalties: { accountId: string; today: number; month: number }[];
  automation?: { type: string; status: string; at: string | null }[];
  storage?: unknown;
};
export type OfficerCounts = {
  managed: number;
  dueToday: number;
  overdue: number;
  upcoming7: number;
};
export type TrendPoint = { day: string; reported: number };
export type OverviewView = {
  today: string;
  batch: OverviewInput['batch'];
  reportWindow: unknown;
  officer?: {
    counts: OfficerCounts;
    progress: { reported: number; pending: number; overdue: number };
    schedules: OverviewSchedule[];
    dailyReport: {
      reported: number;
      due: number;
      figures: boolean;
      outreach: number;
      penalties: number;
    };
    trend: TrendPoint[];
  };
  team?: {
    officers: {
      accountId: string;
      name: string;
      managed: number;
      dueToday: number;
      reportedToday: number;
      overdue: number;
      figuresToday: boolean;
    }[];
    month: { inspected: number; penalties: number; outreach: number };
    trend: TrendPoint[];
  };
  admin?: {
    automation: NonNullable<OverviewInput['automation']>;
    storage: unknown;
  };
};

export function overviewDay(day: string, offset: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function buildOverview(
  input: OverviewInput,
  actor: { id: string; role: Role },
): OverviewView {
  const { today, batch, reportWindow } = input;
  const view: OverviewView = { today, batch, reportWindow };
  const own = actor.role === Role.INSPECTION_OFFICER;
  const schedules = input.schedules.filter(
    (row) => !own || row.accountId === actor.id,
  );
  const statuses = new Map(
    schedules.map((row) => [row, getInspectionStatus(row, today)]),
  );
  const reports = input.reportedDays.filter(
    (row) => !own || row.accountId === actor.id,
  );
  const trend = Array.from({ length: 30 }, (_, index) => {
    const day = overviewDay(today, index - 29);
    return {
      day,
      reported: reports
        .filter((row) => row.day === day)
        .reduce((sum, row) => sum + row.count, 0),
    };
  });
  const counts = (accountId: string): OfficerCounts => {
    const rows = schedules.filter((row) => row.accountId === accountId);
    return {
      managed: batch
        ? input.managed
            .filter((row) => row.accountId === accountId)
            .reduce((sum, row) => sum + row.count, 0)
        : 0,
      dueToday: rows.filter((row) => row.inspectionDay === today).length,
      overdue: rows.filter(
        (row) => statuses.get(row) === InspectionStatus.OVERDUE,
      ).length,
      upcoming7: rows.filter(
        (row) =>
          !row.reported &&
          row.inspectionDay > today &&
          row.inspectionDay <= overviewDay(today, 7),
      ).length,
    };
  };
  if (own) {
    const officerCounts = counts(actor.id);
    const due = schedules.filter((row) => row.inspectionDay === today);
    const reported = schedules.filter(
      (row) => row.reported && row.reportedDay === today,
    ).length;
    view.officer = {
      counts: officerCounts,
      progress: {
        reported: due.filter(
          (row) => statuses.get(row) === InspectionStatus.REPORTED,
        ).length,
        pending: due.filter((row) => !row.reported).length,
        overdue: officerCounts.overdue,
      },
      schedules: schedules
        .filter(
          (row) =>
            statuses.get(row) === InspectionStatus.OVERDUE ||
            statuses.get(row) === InspectionStatus.DUE_TODAY,
        )
        .sort(
          (left, right) =>
            left.inspectionDay.localeCompare(right.inspectionDay) ||
            left.id.localeCompare(right.id),
        )
        .slice(0, 50),
      dailyReport: {
        reported,
        due: officerCounts.dueToday,
        figures: input.figuresAccounts.includes(actor.id),
        outreach: input.outreach
          .filter((row) => row.accountId === actor.id)
          .reduce((sum, row) => sum + row.today, 0),
        penalties: input.penalties
          .filter((row) => row.accountId === actor.id)
          .reduce((sum, row) => sum + row.today, 0),
      },
      trend,
    };
  } else if ([Role.ADMIN, Role.LEADER, Role.DEPUTY].includes(actor.role)) {
    view.team = {
      officers: input.officers.map((officer) => {
        const { managed, dueToday, overdue } = counts(officer.id);
        return {
          accountId: officer.id,
          name: officer.name,
          managed,
          dueToday,
          overdue,
          reportedToday: schedules.filter(
            (row) =>
              row.accountId === officer.id &&
              row.reported &&
              row.reportedDay === today,
          ).length,
          figuresToday: input.figuresAccounts.includes(officer.id),
        };
      }),
      month: {
        inspected: reports
          .filter(
            (row) => row.day >= `${today.slice(0, 7)}-01` && row.day <= today,
          )
          .reduce((sum, row) => sum + row.count, 0),
        outreach: input.outreach.reduce((sum, row) => sum + row.month, 0),
        penalties: input.penalties.reduce((sum, row) => sum + row.month, 0),
      },
      trend,
    };
  }
  if (actor.role === Role.ADMIN)
    view.admin = {
      automation: input.automation ?? [],
      storage: input.storage ?? null,
    };
  return view;
}
