import type { OverviewSchedule } from '../domain/overview';
import type {
  DayCount,
  ManagedStatusCount,
  PenaltyDayCount,
} from '../domain/overview-officers';

export type OverviewScope = {
  accountId?: string;
  today: string;
  from: string;
  to: string;
};
export type OverviewRange = { accountId?: string; from: string; to: string };
export interface OverviewStore {
  openBatch(): Promise<{ id: string; name: string } | null>;
  officers(accountId?: string): Promise<{ id: string; name: string }[]>;
  managed(batchId: string, accountId?: string): Promise<ManagedStatusCount[]>;
  schedules(scope: OverviewScope): Promise<OverviewSchedule[]>;
  reportedDays(scope: OverviewScope): Promise<DayCount[]>;
  inspectedDays(range: OverviewRange): Promise<DayCount[]>;
  penaltyDays(range: OverviewRange): Promise<PenaltyDayCount[]>;
  figuresAccounts(day: string, accountId?: string): Promise<string[]>;
  outreach(
    scope: OverviewScope,
  ): Promise<{ accountId: string; today: number; month: number }[]>;
  automation(
    day: string,
  ): Promise<{ type: string; status: string; at: string | null }[]>;
}
export const OVERVIEW_STORE = Symbol('OVERVIEW_STORE');
