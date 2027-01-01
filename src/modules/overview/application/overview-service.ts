import { Role } from '../../../shared/domain/enums';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { ReportService } from '../../report/application/report-service';
import type { FacilityPlanService } from '../../facility/application/facility-plan-service';
import {
  buildOverview,
  overviewDay,
  type OverviewView,
} from '../domain/overview';
import {
  buildOfficerStats,
  officerPeriods,
  officerRange,
  type DayRange,
  type OfficerStatsView,
} from '../domain/overview-officers';
import type { OverviewScope, OverviewStore } from './overview-port';

export class OverviewService {
  constructor(
    private readonly store: OverviewStore,
    private readonly reports: Pick<ReportService, 'window'>,
    private readonly plans: Pick<FacilityPlanService, 'usage'>,
    private readonly today: () => string,
  ) {}

  async view(actor: Actor): Promise<OverviewView> {
    if (actor.role === null) throw new Error('An overview role is required');
    const today = this.today();
    const monthStart = `${today.slice(0, 7)}-01`;
    const trendStart = overviewDay(today, -29);
    const accountId =
      actor.role === Role.INSPECTION_OFFICER ? actor.id : undefined;
    const scope: OverviewScope = {
      accountId,
      today,
      from: monthStart < trendStart ? monthStart : trendStart,
      to: overviewDay(today, 7),
    };
    const [
      batch,
      reportWindow,
      officers,
      schedules,
      reportedDays,
      figuresAccounts,
      outreach,
      penaltyDays,
      automation,
      storage,
    ] = await Promise.all([
      this.store.openBatch(),
      this.reports.window(),
      this.store.officers(accountId),
      this.store.schedules(scope),
      this.store.reportedDays(scope),
      this.store.figuresAccounts(today, accountId),
      this.store.outreach(scope),
      this.store.penaltyDays({ accountId, from: scope.from, to: today }),
      actor.role === Role.ADMIN ? this.store.automation(today) : undefined,
      actor.role === Role.ADMIN ? this.plans.usage() : undefined,
    ]);
    const managed = batch ? await this.store.managed(batch.id, accountId) : [];
    return buildOverview(
      {
        today,
        batch,
        reportWindow,
        officers,
        managed,
        schedules,
        reportedDays,
        figuresAccounts,
        outreach,
        penaltyDays,
        automation,
        storage,
      },
      { id: actor.id, role: actor.role },
    );
  }

  async officerStats(
    actor: Actor,
    day?: string,
    span?: DayRange,
  ): Promise<OfficerStatsView> {
    if (actor.role === null) throw new Error('An overview role is required');
    const selected = day ?? this.today();
    const accountId =
      actor.role === Role.INSPECTION_OFFICER ? actor.id : undefined;
    const range = {
      accountId,
      ...officerRange(officerPeriods(selected, span)),
    };
    const [batch, officers, registered, penalties] = await Promise.all([
      this.store.openBatch(),
      this.store.officers(accountId),
      this.store.registeredDays(range),
      this.store.penaltyDays(range),
    ]);
    const managed = batch ? await this.store.managed(batch.id, accountId) : [];
    return buildOfficerStats({
      day: selected,
      range: span,
      batch,
      officers,
      managed,
      registered,
      penalties,
    });
  }
}
