import type { OverviewSchedule } from '../domain/overview';

export type OverviewScope = {
  accountId?: string;
  today: string;
  from: string;
  to: string;
};
export interface OverviewStore {
  openBatch(): Promise<{ id: string; name: string } | null>;
  officers(accountId?: string): Promise<{ id: string; name: string }[]>;
  managed(
    batchId: string,
    accountId?: string,
  ): Promise<{ accountId: string; count: number }[]>;
  schedules(scope: OverviewScope): Promise<OverviewSchedule[]>;
  reportedDays(
    scope: OverviewScope,
  ): Promise<{ accountId: string; day: string; count: number }[]>;
  figuresAccounts(day: string, accountId?: string): Promise<string[]>;
  outreach(
    scope: OverviewScope,
  ): Promise<{ accountId: string; today: number; month: number }[]>;
  penalties(
    scope: OverviewScope,
  ): Promise<{ accountId: string; today: number; month: number }[]>;
  automation(
    day: string,
  ): Promise<{ type: string; status: string; at: string | null }[]>;
}
export const OVERVIEW_STORE = Symbol('OVERVIEW_STORE');
