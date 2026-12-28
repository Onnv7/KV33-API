import { FacilityRecordStatus, Role } from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/domain/errors';
import {
  TableColumnError,
  type TableColumnFailure,
} from '../../table-column/domain/table-column';
import { FacilityError, facilityErrorData } from '../domain/facility-error';
import {
  canChangeRecordStatus,
  canEditBatch,
  isCarriedOver,
  canDeleteFacility,
  canManageFacility,
} from '../domain/facility-rules';
import {
  type Facility,
  type FacilityBatchUpdateItem,
  type FacilityChanges,
  type FacilityForDeletion,
  type CustomValuesInput,
  type FacilityInput,
  type FacilityQuery,
  type FacilityStore,
  type FacilityUpdate,
  type NewFacility,
} from './facility-port';

type CurrentUser = { id: string; role: Role | null };

const columnValidationErrors: Partial<
  Record<TableColumnFailure, { subErrorMessage: string }>
> = {
  invalid: ErrorResponseData.TABLE_COLUMN_INVALID,
  'invalid-value': ErrorResponseData.TABLE_COLUMN_INVALID_VALUE,
  'required-value': ErrorResponseData.TABLE_COLUMN_REQUIRED_VALUE,
  'duplicate-value': ErrorResponseData.TABLE_COLUMN_DUPLICATE_VALUE,
};

function updateFailureMessage(error: unknown) {
  if (error instanceof FacilityError) {
    const data = facilityErrorData[error.reason];
    return 'subErrorMessage' in data ? data.subErrorMessage : data.errorMessage;
  }
  if (error instanceof TableColumnError) {
    const data = columnValidationErrors[error.reason];
    if (data) {
      return (
        error.detail ??
        (error.label
          ? `${error.label} — ${data.subErrorMessage}`
          : data.subErrorMessage)
      );
    }
  }
  throw error;
}

export class FacilityService {
  constructor(private readonly store: FacilityStore) {}

  private async openBatch(id: string) {
    const batch = await this.store.findOpenBatch(id);
    if (!batch) throw new FacilityError('batch-not-found');
    return batch;
  }

  private async industry(id: string | null | undefined, withField: boolean) {
    if (!id?.trim()) return null;
    id = id.trim();
    const industry = await this.store.findIndustry(id, withField);
    if (!industry) throw new FacilityError('industry-not-found');
    return industry;
  }

  private async ownerOfNewFacility(user: CurrentUser, accountId?: string) {
    if (user.role !== Role.ADMIN) {
      if (accountId && accountId !== user.id)
        throw new FacilityError('forbidden');
      return this.store.findAccount(user.id);
    }
    const officer = accountId
      ? await this.store.findActiveOfficer(accountId)
      : null;
    if (!officer) throw new FacilityError('officer-not-found');
    return officer;
  }

  async createFacility(
    user: CurrentUser,
    body: FacilityInput &
      CustomValuesInput & { batchId: string; accountId?: string },
  ) {
    const account = await this.ownerOfNewFacility(user, body.accountId);
    const industry = await this.industry(body.industryId, true);
    const batch = await this.openBatch(body.batchId);
    return this.store.saveCreated(
      this.buildFacility(body, industry, {
        account,
        batch,
        facilityRecordStatus: FacilityRecordStatus.NEW,
      }),
      body.customValues ?? {},
    );
  }

  async createFacilityList(
    user: CurrentUser,
    body: {
      batchId: string;
      accountId?: string;
      facilityList: (FacilityInput & CustomValuesInput)[];
    },
  ) {
    const batch = await this.openBatch(body.batchId);
    const account = await this.ownerOfNewFacility(user, body.accountId);
    const facilities: NewFacility[] = [];
    for (const item of body.facilityList) {
      const industry = await this.industry(item.industryId, true);
      facilities.push(
        this.buildFacility(item, industry, {
          account,
          batch,
          facilityRecordStatus: FacilityRecordStatus.NEW,
        }),
      );
    }
    await this.store.saveList(
      facilities,
      body.facilityList.map(({ customValues }) => customValues ?? {}),
    );
  }

  private buildFacility(
    body: FacilityInput,
    industry: NewFacility['industry'],
    history: NewFacility['managementHistoryList'][number],
  ): NewFacility {
    return this.store.create({
      name: body.name,
      pc07RecordCode: body.pc07RecordCode,
      commandCenter: { code: body.commandCenter?.code ?? null },
      streetName: body.streetName,
      neighborhood: body.neighborhood,
      ward: body.ward,
      industry,
      managementHistoryList: [history],
    });
  }

  async getFacilityById(id: string, batchId: string) {
    const facility = await this.store.get(id, batchId);
    if (!facility) return facility;
    const [result] = await this.markDeletable([facility]);
    return result;
  }

  async updateFacility(
    user: CurrentUser,
    id: string,
    batchId: string,
    body: FacilityUpdate & CustomValuesInput,
  ) {
    await this.saveFacilityUpdate(user, id, batchId, { body, partial: false });
  }

  async batchUpdateFacilities(
    user: CurrentUser,
    batchId: string,
    items: FacilityBatchUpdateItem[],
  ) {
    const saved: string[] = [];
    const failed: { facilityId: string; message: string }[] = [];
    for (const { facilityId, changes } of items) {
      try {
        await this.saveFacilityUpdate(user, facilityId, batchId, {
          body: changes,
          partial: true,
        });
        saved.push(facilityId);
      } catch (error) {
        failed.push({ facilityId, message: updateFailureMessage(error) });
      }
    }
    return { saved, failed };
  }

  private async saveFacilityUpdate(
    user: CurrentUser,
    id: string,
    batchId: string,
    update:
      | { body: FacilityUpdate & CustomValuesInput; partial: false }
      | { body: FacilityChanges; partial: true },
  ) {
    const facility = await this.store.findForUpdate(id, batchId);
    if (!facility) throw new FacilityError('facility-not-found');
    const batchHistories = facility.managementHistoryList.filter(
      (history) => history.batch?.id === batchId,
    );
    if (!canManageFacility(user, batchHistories))
      throw new FacilityError('forbidden');
    const [history] = batchHistories;
    if (!canEditBatch(user, history.batch.status))
      throw new FacilityError('batch-closed');
    const { body, partial } = update;
    const facilityRecordStatus =
      update.partial === true
        ? history.facilityRecordStatus
        : update.body.facilityRecordStatus;
    if (
      !canChangeRecordStatus(history.facilityRecordStatus, facilityRecordStatus)
    )
      throw new FacilityError('record-status-flow');
    if (
      history.facilityRecordStatus !== facilityRecordStatus &&
      isCarriedOver(history.batch, facility.managementHistoryList)
    )
      throw new FacilityError('record-carried-over');
    if (!partial || body.industryId !== undefined)
      facility.industry = await this.industry(body.industryId, false);
    if (!partial || body.name !== undefined) facility.name = body.name;
    history.facilityRecordStatus = facilityRecordStatus;
    if (!partial || body.pc07RecordCode !== undefined)
      facility.pc07RecordCode = body.pc07RecordCode;
    if (
      !partial ||
      body.commandCenter === null ||
      body.commandCenter?.code !== undefined
    ) {
      facility.commandCenter = {
        ...facility.commandCenter,
        code: body.commandCenter?.code ?? null,
      };
    }
    if (!partial || body.streetName !== undefined)
      facility.streetName = body.streetName;
    if (!partial || body.neighborhood !== undefined)
      facility.neighborhood = body.neighborhood;
    if (!partial || body.ward !== undefined) facility.ward = body.ward;

    await this.store.save(facility, body.customValues ?? {});
  }

  private async findDeletableIds(facilities: { id: string }[]) {
    const usage = await this.store.findUsage(facilities.map(({ id }) => id));
    return new Set(
      usage
        .filter(({ histories, inspections }) =>
          canDeleteFacility(histories, inspections),
        )
        .map(({ id }) => id),
    );
  }

  private async markDeletable(facilities: Facility[]): Promise<Facility[]> {
    const deletable = await this.findDeletableIds(facilities);
    return facilities.map((facility) => ({
      ...facility,
      canDelete: deletable.has(facility.id),
    }));
  }

  private async list(query: FacilityQuery, accountId?: string) {
    const [facilityList, totalItems] = await this.store.list(query, accountId);
    return {
      facilityList: await this.markDeletable(facilityList),
      totalItems,
      totalPages:
        query.pageSize === 0
          ? Number(totalItems > 0)
          : Math.ceil(totalItems / query.pageSize),
    };
  }

  getAllFacilityList(query: FacilityQuery) {
    return this.list(query);
  }

  getFacilityList(user: CurrentUser, accountId: string, query: FacilityQuery) {
    if (user.role !== Role.ADMIN && user.id !== accountId)
      throw new FacilityError('forbidden');
    return this.list(query, accountId);
  }

  async createFacilityListExcel(buffer: Buffer) {
    const rows = await this.store.readExcel(buffer);
    await this.store.saveList(rows);
  }

  async deleteFacility(user: CurrentUser, id: string) {
    await this.deleteFacilityList(user, [id]);
  }

  async deleteFacilityList(user: CurrentUser, ids: string[]) {
    const facilities: FacilityForDeletion[] = [];
    for (const id of new Set(ids)) {
      const facility =
        user.role === Role.ADMIN
          ? await this.store.findForDeletion(id)
          : await this.store.findForDeletionInOpenBatch(id);
      if (!facility) throw new FacilityError('facility-not-found');
      if (!canManageFacility(user, facility.managementHistoryList))
        throw new FacilityError('forbidden');
      facilities.push(facility);
    }
    const deletable = await this.findDeletableIds(facilities);
    if (deletable.size !== facilities.length)
      throw new FacilityError('cannot-delete');
    await this.store.softDelete(facilities);
  }
}
