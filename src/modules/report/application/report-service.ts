import { savePenaltyFailure } from '../../penalty/domain/penalty-rules';
import { validRange, validPage, scope, pageOf } from './report-list';
import { Role } from '../../../shared/domain/enums';
import { adminUpdate } from '../../../shared/domain/last-update';
import {
  isLateReport,
  type Actor,
} from '../../inspection/domain/inspection-schedule';
import {
  defaultWindow,
  isValidWindow,
  windowState,
  type WindowTimes,
} from '../domain/report-window';
import {
  deleteFailure,
  saveFailure,
  type ReportClock,
} from '../domain/report-rules';
import { summarizeReports } from '../domain/report-summary';
import {
  ReportError,
  type PendingQuery,
  type ReportFields,
  type ReportListQuery,
  type ReportStore,
  type StoredSchedule,
  type SummaryQuery,
} from './report-port';

function reportState(
  row: StoredSchedule,
  reportedDay: string | null,
  hasPenalty: boolean,
) {
  return {
    accountId: row.officerId,
    scheduledDay: row.scheduledOn,
    reportedDay,
    hasPenalty,
  };
}

export class ReportService {
  constructor(
    private readonly store: ReportStore,
    private readonly vietnamDay: (at: Date) => string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async pending(actor: Actor, query: PendingQuery) {
    if (!validPage(query)) throw new ReportError('invalid');
    const { from, to } = query;
    if ((from === undefined) !== (to === undefined) || !validRange(from, to))
      throw new ReportError('invalid');
    const clock = await this.clock();
    const rows = await this.store.pending(scope(actor, query), clock.today);
    return pageOf(query, rows, ({ reportedOn, ...row }) => ({
      ...row,
      canReport:
        saveFailure(
          actor,
          reportState(row, reportedOn ?? null, false),
          clock,
        ) === null,
    }));
  }

  async list(actor: Actor, query: ReportListQuery) {
    if (!validPage(query)) throw new ReportError('invalid');
    if (!validRange(query.from, query.to)) throw new ReportError('invalid');
    const clock = await this.clock();
    const rows = await this.store.list(scope(actor, query));
    return pageOf(query, rows, ({ lastUpdate, ...row }) => {
      const state = reportState(row, row.reportedOn, row.hasPenalty);
      const canEdit = saveFailure(actor, state, clock) === null;
      return {
        ...row,
        late: isLateReport({ ...state, postponed: row.postponed }),
        canReport: canEdit,
        canEdit,
        canPenalize:
          savePenaltyFailure(
            actor,
            { ...state, penaltyDay: row.penalty?.reportedOn ?? null },
            clock,
          ) === null,
        canDelete: deleteFailure(actor, state, clock, true) === null,
        ...adminUpdate(actor.role, lastUpdate),
      };
    });
  }

  async summary(actor: Actor, query: SummaryQuery) {
    if (query.from === undefined || query.to === undefined)
      throw new ReportError('invalid');
    if (!validRange(query.from, query.to)) throw new ReportError('invalid');
    const {
      reports,
      schedules,
      types,
      days,
      facets,
      columnFacets,
      sumColumns,
      insuranceAvailable,
      facilityStatusColumn,
    } = await this.store.groups(
      scope(actor, query),
      this.vietnamDay(this.now()),
    );
    return {
      ...summarizeReports(
        reports,
        schedules,
        types,
        days,
        sumColumns,
        insuranceAvailable,
        facilityStatusColumn,
      ),
      facets,
      columnFacets,
    };
  }

  async save(actor: Actor, inspectionId: string, fields: ReportFields) {
    await this.store.save(
      actor,
      inspectionId,
      {
        ...fields,
        customValues:
          fields.customValues === undefined ? {} : fields.customValues,
      },
      await this.clock(),
    );
  }

  async setPostponed(actor: Actor, inspectionId: string, postponed: boolean) {
    const clock = await this.clock();
    await this.store.setPostponed(actor, inspectionId, postponed, clock);
  }

  async remove(actor: Actor, inspectionId: string, withPenalty: boolean) {
    const clock = await this.clock();
    await this.store.remove(actor, inspectionId, withPenalty, clock);
  }

  async window() {
    return windowState(await this.windowSettings(), this.now());
  }

  async setWindow(actor: Actor, times: WindowTimes) {
    if (actor.role !== Role.ADMIN) throw new ReportError('forbidden');
    if (!isValidWindow(times)) throw new ReportError('invalid');
    await this.store.saveWindow(actor.id, {
      openTime: times.openTime,
      lockTime: times.lockTime,
      manualOpen: null,
      manualAt: null,
    });
    return this.window();
  }

  async setManual(actor: Actor, isOpen: boolean) {
    if (actor.role !== Role.ADMIN) throw new ReportError('forbidden');
    await this.store.saveWindow(actor.id, {
      ...(await this.windowSettings()),
      manualOpen: isOpen,
      manualAt: this.now(),
    });
    return this.window();
  }

  private async windowSettings() {
    return (await this.store.findWindow()) ?? defaultWindow;
  }

  async clock(): Promise<ReportClock> {
    const settings = await this.windowSettings();
    const now = this.now();
    return {
      today: this.vietnamDay(now),
      isOpen: windowState(settings, now).isOpen,
    };
  }
}
