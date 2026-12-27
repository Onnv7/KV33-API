import { Role } from '../../../shared/domain/enums';
import { adminUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import {
  pageOf,
  scope,
  validPage,
  validRange,
} from '../../report/application/report-list';
import type { ReportClock } from '../../report/domain/report-rules';
import {
  canReadOutreach,
  canWriteOutreach,
  editOutreachFailure,
  normalizeOrganisation,
  normalizeWard,
  resolveOfficerId,
  saveOutreachFailure,
  validOutreachOfficer,
  type OutreachInput,
} from '../domain/outreach-rules';
import {
  OutreachError,
  type OutreachListQuery,
  type OutreachStore,
  type OutreachSummaryQuery,
  type StoredOutreach,
} from './outreach-port';

function outreachRow(
  actor: Actor,
  { lastUpdate, ...row }: StoredOutreach,
  clock: ReportClock,
) {
  const editable = editOutreachFailure(actor, row, clock) === null;
  return {
    ...row,
    canEdit: editable,
    canDelete: editable,
    ...adminUpdate(actor.role, lastUpdate),
  };
}

export class OutreachService {
  constructor(
    private readonly store: OutreachStore,
    private readonly clock: () => Promise<ReportClock>,
  ) {}

  async list(actor: Actor, query: OutreachListQuery) {
    if (!canReadOutreach(actor)) throw new OutreachError('forbidden');
    if (
      !validPage({ ...query, keyword: query.search }) ||
      !validRange(query.from, query.to)
    )
      throw new OutreachError('invalid');
    const clock = await this.clock();
    const rows = await this.store.list(scope(actor, query));
    return pageOf(query, rows, (row) => outreachRow(actor, row, clock));
  }

  async summary(actor: Actor, query: OutreachSummaryQuery) {
    if (!canReadOutreach(actor)) throw new OutreachError('forbidden');
    if (
      query.from === undefined ||
      query.to === undefined ||
      !validRange(query.from, query.to)
    )
      throw new OutreachError('invalid');
    return this.store.summary(scope(actor, query));
  }

  async officers(actor: Actor) {
    if (![Role.ADMIN, Role.LEADER, Role.DEPUTY].includes(actor.role))
      throw new OutreachError('forbidden');
    return this.store.officers();
  }

  async save(actor: Actor, id: string | null, input: OutreachInput) {
    if (!canWriteOutreach(actor)) throw new OutreachError('forbidden');
    const clock = await this.clock();
    return this.store.change(async (transaction) => {
      const previous = id === null ? null : await transaction.find(id);
      if (id !== null && !previous) throw new OutreachError('not-found');
      const failure = saveOutreachFailure(actor, input, previous, clock);
      if (failure) throw new OutreachError(failure);

      const officerId = resolveOfficerId(actor, input.officerId, previous);
      if (
        actor.role === Role.ADMIN &&
        !validOutreachOfficer(await transaction.officer(officerId))
      ) {
        throw new OutreachError('invalid');
      }

      const { facilityId = null } = input;
      const ward = normalizeWard(input.ward);
      if (
        ward === undefined ||
        (facilityId !== null &&
          (typeof facilityId !== 'string' || !facilityId.trim()))
      ) {
        throw new OutreachError('invalid');
      }
      const facilityName =
        facilityId === null ? null : await transaction.facilityName(facilityId);
      if (facilityId !== null && facilityName === null)
        throw new OutreachError('invalid');
      const organisationName = normalizeOrganisation(
        input.organisationName,
        facilityName,
        facilityId === null ? await transaction.organisationRules() : {},
      );
      if (organisationName === null) throw new OutreachError('invalid');

      const row = await transaction.save(
        previous,
        { day: input.day, officerId, facilityId, organisationName, ward },
        actor.id,
        input.customValues === undefined ? {} : input.customValues,
      );
      return outreachRow(actor, row, clock);
    });
  }

  async remove(actor: Actor, id: string) {
    if (!canWriteOutreach(actor)) throw new OutreachError('forbidden');
    const clock = await this.clock();
    await this.store.change(async (transaction) => {
      const row = await transaction.find(id);
      if (!row) throw new OutreachError('not-found');
      const failure = editOutreachFailure(actor, row, clock);
      if (failure) throw new OutreachError(failure);
      await transaction.remove(id);
    });
  }
}
