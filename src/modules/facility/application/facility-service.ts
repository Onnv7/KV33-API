import { FacilityRecordStatus, Role } from '../../../shared/domain/enums';
import {
  approvalStatusFor,
  canChangeRecordStatus,
  canEditBatch,
  isCarriedOver,
  canDeleteFacility,
  canManageFacility,
  isValidAppendixList,
} from '../domain/facility-rules';
import {
  FacilityError,
  type Facility,
  type FacilityForDeletion,
  type CustomValuesInput,
  type FacilityInput,
  type FacilityQuery,
  type FacilityStore,
  type FacilityUpdate,
  type NewFacility,
} from './facility-port';

type CurrentUser = { id: string; role: Role | null };

export class FacilityService {
  constructor(private readonly store: FacilityStore) {}

  private async openBatch(id: string) {
    const batch = await this.store.findOpenBatch(id);
    if (!batch) throw new FacilityError('batch-not-found');
    return batch;
  }

  private async industry(id: string, withField: boolean) {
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
      await this.buildFacility('single', body, industry, {
        account,
        batch,
        facilityRecordStatus: FacilityRecordStatus.NEW,
      }),
      body.customValues,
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
        await this.buildFacility('list', item, industry, {
          account,
          batch,
          facilityRecordStatus: FacilityRecordStatus.NEW,
        }),
      );
    }
    await this.store.saveList(
      facilities,
      body.facilityList.map(({ customValues }) => customValues),
    );
  }

  private async buildFacility(
    source: 'single' | 'list',
    body: FacilityInput,
    industry: NewFacility['industry'],
    history: NewFacility['managementHistoryList'][number],
  ): Promise<NewFacility> {
    const names = body.facilityAppendixList;
    if (!isValidAppendixList(names)) throw new FacilityError('invalid-data');
    const facilityAppendixList = await this.store.findByNames(names);
    if (!facilityAppendixList?.length || facilityAppendixList.includes(null))
      throw new FacilityError('appendix-not-found');
    return this.store.create({
      name: body.name,
      facilityStatus: body.facilityStatus,
      ownerType: body.ownerType,
      pc07RecordCode: body.pc07RecordCode,
      commandCenter:
        source === 'single'
          ? {
              code: body.commandCenter.code,
              isDbDeclared: body.commandCenter.isDbDeclared,
              isTransmissionCommitted:
                body.commandCenter.isTransmissionCommitted,
              hasInstalledTransmission:
                body.commandCenter.hasInstalledTransmission,
            }
          : { ...body.commandCenter },
      streetName: body.streetName,
      neighborhood: body.neighborhood,
      ward: body.ward,
      establishedYear: body.establishedYear,
      fireSafetyApprovalStatus: approvalStatusFor(
        names,
        body.fireSafetyApprovalStatus,
      ),
      facilityAppendixList,
      facilityScale: {
        numberOfFloors: body.numberOfFloors,
        totalArea: body.totalArea,
        volume: body.volume,
      },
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
    if (
      !canChangeRecordStatus(
        history.facilityRecordStatus,
        body.facilityRecordStatus,
      )
    )
      throw new FacilityError('record-status-flow');
    if (
      history.facilityRecordStatus !== body.facilityRecordStatus &&
      isCarriedOver(history.batch, facility.managementHistoryList)
    )
      throw new FacilityError('record-carried-over');
    const industry = await this.industry(body.industryId, false);
    const names = body.facilityAppendixList;
    if (!isValidAppendixList(names)) throw new FacilityError('invalid-data');
    const appendixList = await this.store.findMatchingAppendices(names);
    if (!appendixList?.length || appendixList.length !== names.length)
      throw new FacilityError('appendix-not-found');
    facility.industry = industry;
    facility.name = body.name;
    facility.facilityStatus = body.facilityStatus;
    history.facilityRecordStatus = body.facilityRecordStatus;
    facility.ownerType = body.ownerType;
    facility.pc07RecordCode = body.pc07RecordCode;
    facility.commandCenter = {
      ...facility.commandCenter,
      ...body.commandCenter,
    };
    facility.streetName = body.streetName;
    facility.neighborhood = body.neighborhood;
    facility.ward = body.ward;
    facility.establishedYear = body.establishedYear;
    facility.fireSafetyApprovalStatus = approvalStatusFor(
      names,
      body.fireSafetyApprovalStatus,
    );
    facility.facilityAppendixList = appendixList;
    facility.facilityScale = {
      ...facility.facilityScale,
      numberOfFloors: body.numberOfFloors,
      totalArea: body.totalArea,
      volume: body.volume,
    };

    await this.store.save(facility, body.customValues);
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
      totalPages: Math.ceil(totalItems / query.pageSize),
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
