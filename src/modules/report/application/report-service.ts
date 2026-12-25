import { Role } from '../../../shared/domain/enums';
import { adminUpdate } from '../../../shared/domain/last-update';
import {
  isLateReport,
  parseInspectionDay,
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
  type ReportPage,
  type ReportStore,
  type StoredSchedule,
  type SummaryQuery,
} from './report-port';

function validateRange(from?: string, to?: string) {
  if (
    (from !== undefined &&
      (typeof from !== 'string' || !parseInspectionDay(from))) ||
    (to !== undefined && (typeof to !== 'string' || !parseInspectionDay(to))) ||
    (from !== undefined && to !== undefined && from > to)
  )
    throw new ReportError('invalid');
}

function validatePage({ page, pageSize, keyword }: PendingQuery) {
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100 ||
    (keyword !== undefined &&
      (typeof keyword !== 'string' || Array.from(keyword).length > 200))
  )
    throw new ReportError('invalid');
}

function scope<T extends { officerId?: string }>(actor: Actor, query: T): T {
  return {
    ...query,
    officerId:
      actor.role === Role.INSPECTION_OFFICER ? actor.id : query.officerId,
  };
}

function pageOf<T, R>(
  { page, pageSize }: PendingQuery,
  { items, totalItems }: ReportPage<T>,
  map: (item: T) => R,
) {
  return {
    items: items.map(map),
    totalItems,
    page,
    pageSize,
    totalPages: Math.ceil(totalItems / pageSize),
  };
}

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

function agencyName(actor: Actor, value: string) {
  if (actor.role !== Role.ADMIN) throw new ReportError('forbidden');
  const name = value.trim().replace(/\s+/g, ' ');
  if (name === '' || name.length > 150) throw new ReportError('invalid');
  return name;
}

export class ReportService {
  constructor(
    private readonly store: ReportStore,
    private readonly vietnamDay: (at: Date) => string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async pending(actor: Actor, query: PendingQuery) {
    validatePage(query);
    const clock = await this.clock();
    const rows = await this.store.pending(scope(actor, query), clock.today);
    return pageOf(query, rows, (row) => ({
      ...row,
      canReport:
        saveFailure(actor, reportState(row, null, false), clock) === null,
    }));
  }

  async list(actor: Actor, query: ReportListQuery) {
    validatePage(query);
    validateRange(query.from, query.to);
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
        canDelete: deleteFailure(actor, state, clock, true) === null,
        ...adminUpdate(actor.role, lastUpdate),
      };
    });
  }

  async summary(actor: Actor, query: SummaryQuery) {
    if (query.from === undefined || query.to === undefined)
      throw new ReportError('invalid');
    validateRange(query.from, query.to);
    const { reports, schedules, agencies } = await this.store.groups(
      scope(actor, query),
      this.vietnamDay(this.now()),
    );
    return summarizeReports(reports, schedules, agencies);
  }

  async save(actor: Actor, inspectionId: string, fields: ReportFields) {
    const hasInsurance = fields.insuranceRequired && fields.hasInsurance;
    await this.store.save(
      actor,
      inspectionId,
      { ...fields, hasInsurance },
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

  agencies() {
    return this.store.findAgencies();
  }

  async addAgency(actor: Actor, name: string) {
    await this.store.addAgency(agencyName(actor, name));
  }

  async renameAgency(actor: Actor, id: string, name: string) {
    await this.store.renameAgency(id, agencyName(actor, name));
  }

  async retireAgency(actor: Actor, id: string) {
    if (actor.role !== Role.ADMIN) throw new ReportError('forbidden');
    await this.store.retireAgency(id);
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

  private async clock(): Promise<ReportClock> {
    const { isOpen } = await this.window();
    return { today: this.vietnamDay(this.now()), isOpen };
  }
}
