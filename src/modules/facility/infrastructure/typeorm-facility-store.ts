import { Injectable } from '@nestjs/common';
import { FacilityExcelReader } from './facility-excel.reader';
import { FacilityRepository } from './facility.repository';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { IndustryRepository } from '../../industry/infrastructure/industry.repository';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { FacilityAppendixRepository } from './facility-appendix.repository';
import {
  AccountStatus,
  BatchStatus,
  Role,
  type FacilityAppendix,
} from '../../../shared/domain/enums';
import { In } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { lockTableColumns } from '../../table-column/infrastructure/table-column-lock';
import type {
  Facility,
  FacilityForDeletion,
  FacilityQuery,
  FacilityStore,
  FacilityUsage,
  NewFacility,
} from '../application/facility-port';

@Injectable()
export class TypeOrmFacilityStore implements FacilityStore {
  constructor(
    private readonly facilityRepository: FacilityRepository,
    private readonly accountRepository: AccountRepository,
    private readonly industryRepository: IndustryRepository,
    private readonly batchRepository: BatchRepository,
    private readonly facilityAppendixRepository: FacilityAppendixRepository,
    private readonly facilityExcelReader: FacilityExcelReader,
  ) {}

  async findAccount(id: string) {
    return await this.accountRepository.findOneBy({ id });
  }

  findActiveOfficer(id: string) {
    return this.accountRepository.findOneBy({
      id,
      status: AccountStatus.ACTIVE,
      role: { name: Role.INSPECTION_OFFICER },
    });
  }

  async findOpenBatch(id: string) {
    return await this.batchRepository.findOne({
      where: { id, status: BatchStatus.OPEN },
    });
  }

  async findIndustry(id: string, withField: boolean) {
    return await this.industryRepository.findOne({
      where: { id },
      ...(withField ? { relations: { field: true } } : {}),
    });
  }

  async findByNames(names: FacilityAppendix[]) {
    return await this.facilityAppendixRepository.findByNames(names);
  }

  async findMatchingAppendices(names: FacilityAppendix[]) {
    return await this.facilityAppendixRepository.find({
      where: { name: In(names) },
    });
  }

  create(data: NewFacility): NewFacility {
    return this.facilityRepository.create(data);
  }

  async saveCreated(
    data: NewFacility,
    customValues?: CustomValueChanges,
  ): Promise<Facility> {
    return this.facilityRepository.manager.transaction(async (manager) =>
      manager.save(FacilityEntity, {
        ...data,
        customValues: await applyCustomValues(
          manager,
          'facility',
          null,
          null,
          customValues,
        ),
      }),
    );
  }

  async saveList(
    data: NewFacility[],
    customValues: (CustomValueChanges | undefined)[] = [],
  ) {
    if (customValues.every((changes) => changes === undefined)) {
      await this.facilityRepository.save(data);
      return;
    }
    await this.facilityRepository.manager.transaction(async (manager) => {
      for (const [index, facility] of data.entries()) {
        await manager.save(FacilityEntity, {
          ...facility,
          customValues: await applyCustomValues(
            manager,
            'facility',
            null,
            null,
            customValues[index],
          ),
        });
      }
    });
  }

  async get(facilityId: string, batchId: string): Promise<Facility | null> {
    const facility = await this.facilityRepository.findOne({
      where: {
        id: facilityId,
        managementHistoryList: {
          batch: {
            id: batchId,
          },
        },
      },
      relations: {
        facilityScale: true,
        commandCenter: true,
        managementHistoryList: {
          batch: true,
          account: {
            profile: true,
          },
        },
        industry: { field: true },
        editedBy: {
          profile: true,
        },
        facilityAppendixList: true,
      },
    });
    return facility;
  }

  async findForUpdate(
    facilityId: string,
    batchId: string,
  ): Promise<Facility | null> {
    // Load every history: saving a partial list detaches the missing ones.
    const facility = await this.facilityRepository.findOne({
      where: { id: facilityId, isDeleted: false },
      relations: {
        managementHistoryList: {
          batch: true,
          account: true,
        },
        facilityAppendixList: true,
        commandCenter: true,
        facilityScale: true,
      },
    });
    const isInBatch = facility?.managementHistoryList.some(
      ({ batch }) => batch?.id === batchId,
    );
    return isInBatch ? facility : null;
  }

  async save(facility: Facility, customValues?: CustomValueChanges) {
    // Force a parent update (and its editor subscriber) even for child-only edits.
    facility.updatedAt = new Date();
    await this.facilityRepository.manager.transaction(async (manager) => {
      if (customValues !== undefined)
        await lockTableColumns(manager, 'pessimistic_write');
      const stored = await manager.findOneOrFail(FacilityEntity, {
        select: { id: true, customValues: true },
        where: { id: facility.id },
        lock: { mode: 'pessimistic_write' },
      });
      facility.customValues = await applyCustomValues(
        manager,
        'facility',
        facility.id,
        stored.customValues,
        customValues,
      );
      await manager.save(FacilityEntity, facility);
    });
  }

  findForDeletion(facilityId: string): Promise<FacilityForDeletion | null> {
    return this.facilityRepository.findOne({
      where: { id: facilityId, isDeleted: false },
      relations: { managementHistoryList: { account: true } },
    });
  }

  async findForDeletionInOpenBatch(
    facilityId: string,
  ): Promise<FacilityForDeletion> {
    const facility =
      await this.facilityRepository.findOneOrFailByIdWithOpenedBatch(
        facilityId,
        false,
        {
          managementHistoryList: { account: true },
        },
      );

    return facility;
  }

  findUsage(ids: string[]): Promise<FacilityUsage[]> {
    return this.facilityRepository.findUsage(ids);
  }

  // One save call keeps the whole deletion in a single transaction.
  async softDelete(facilities: FacilityForDeletion[]) {
    await this.facilityRepository.save(
      facilities.map(({ id }) => ({ id, isDeleted: true })),
    );
  }

  async list(
    query: FacilityQuery,
    accountId?: string,
  ): Promise<[Facility[], number]> {
    const result =
      accountId === undefined
        ? await this.facilityRepository.findAllWithFilters(query)
        : await this.facilityRepository.findAllByAccount({
            ...query,
            accountId,
          });
    return result;
  }

  async readExcel(buffer: Buffer): Promise<NewFacility[]> {
    // Preserve the circular facility references in the imported histories.
    return await this.facilityExcelReader.readDataSheet(buffer);
  }
}
