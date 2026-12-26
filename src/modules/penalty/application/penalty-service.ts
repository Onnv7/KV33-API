import { OwnerType, Role } from '../../../shared/domain/enums';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import {
  pageOf,
  scope,
  validPage,
  validRange,
} from '../../report/application/report-list';
import type { SummaryQuery } from '../../report/application/report-port';
import type { ReportClock } from '../../report/domain/report-rules';
import {
  deletePenaltyFailure,
  savePenaltyFailure,
  type PenaltyFields,
} from '../domain/penalty-rules';
import {
  PenaltyError,
  type PenaltyListQuery,
  type PenaltyStore,
} from './penalty-port';

export class PenaltyService {
  constructor(
    private readonly store: PenaltyStore,
    private readonly clock: () => Promise<ReportClock>,
  ) {}

  async list(actor: Actor, query: PenaltyListQuery) {
    if (
      !validPage(query) ||
      !validRange(query.from, query.to) ||
      (query.group !== undefined &&
        !['1', '2', 'none'].includes(query.group)) ||
      (query.ownerType !== undefined &&
        query.ownerType !== 'none' &&
        !Object.values(OwnerType).includes(query.ownerType)) ||
      (query.typeId !== undefined &&
        (typeof query.typeId !== 'string' || !query.typeId))
    )
      throw new PenaltyError('invalid');
    const clock = await this.clock();
    const rows = await this.store.list(scope(actor, query));
    return pageOf(query, rows, ({ lastUpdate, ...row }) => {
      const state = {
        accountId: row.officerId,
        reportedDay: row.inspectionReportedOn,
        penaltyDay: row.penaltyReportedOn,
      };
      return {
        ...row,
        canEdit: savePenaltyFailure(actor, state, clock) === null,
        canDelete: deletePenaltyFailure(actor, state, clock) === null,
        ...(actor.role === Role.ADMIN ? { lastUpdate } : {}),
      };
    });
  }

  async summary(actor: Actor, query: SummaryQuery) {
    if (
      query.from === undefined ||
      query.to === undefined ||
      !validRange(query.from, query.to)
    )
      throw new PenaltyError('invalid');
    return this.store.summary(scope(actor, query));
  }

  async save(actor: Actor, inspectionId: string, fields: PenaltyFields) {
    await this.store.save(actor, inspectionId, fields, await this.clock());
  }

  async remove(actor: Actor, inspectionId: string) {
    await this.store.remove(actor, inspectionId, await this.clock());
  }
}
