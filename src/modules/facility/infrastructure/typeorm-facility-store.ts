import { Inject, Injectable } from '@nestjs/common';
import { In, type Repository } from 'typeorm';
import { FacilityPlanImageEntity } from '../../../database/entities/facility-plan-image.entity';
import { DiskFacilityPlanStorage } from './disk-facility-plan-storage';
import type { FacilityPlanStorage } from '../application/facility-plan-service';
import { applyBuiltinFields, facilityFields } from './apply-builtin-fields';
import { FacilityExcelReader } from './facility-excel.reader';
import { FacilityRepository } from './facility.repository';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { IndustryRepository } from '../../industry/infrastructure/industry.repository';
import { BatchRepository } from '../../batch/infrastructure/batch.repository';
import { AccountStatus, BatchStatus, Role } from '../../../shared/domain/enums';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { lockTableColumns } from '../../table-column/infrastructure/table-column-lock';
import { classificationRules } from '../domain/facility-classification';
import { facilityCustomValues } from '../domain/facility-custom-values';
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
    private readonly facilityExcelReader: FacilityExcelReader,
    @Inject(DiskFacilityPlanStorage)
    private readonly planStorage?: FacilityPlanStorage,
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

  create(data: NewFacility): NewFacility {
    return this.facilityRepository.create(data);
  }

  async saveCreated(
    data: NewFacility,
    customValues?: CustomValueChanges,
  ): Promise<Facility> {
    return this.facilityRepository.manager.transaction(async (manager) => {
      await lockTableColumns(manager, 'pessimistic_write');
      applyBuiltinFields(data, await facilityFields(manager));
      return manager.save(FacilityEntity, {
        ...data,
        customValues: await applyCustomValues(
          manager,
          'facility',
          null,
          null,
          customValues ?? {},
          facilityCustomValues,
          classificationRules,
          true,
        ),
      });
    });
  }

  async saveList(
    data: NewFacility[],
    customValues: (CustomValueChanges | undefined)[] = [],
  ) {
    await this.facilityRepository.manager.transaction(async (manager) => {
      await lockTableColumns(manager, 'pessimistic_write');
      const fields = await facilityFields(manager);
      for (const [index, facility] of data.entries()) {
        applyBuiltinFields(
          facility,
          fields,
          `Dòng ${index + 1}${facility.name ? `: ${facility.name}` : ''}`,
        );
        await manager.save(FacilityEntity, {
          ...facility,
          customValues: await applyCustomValues(
            manager,
            'facility',
            null,
            null,
            customValues[index] ?? facility.customValues ?? {},
            facilityCustomValues,
            classificationRules,
            true,
          ),
        });
      }
    });
  }

  async get(
    facilityId: string,
    batchId: string,
    repository: Repository<FacilityEntity> = this.facilityRepository,
  ): Promise<FacilityEntity | null> {
    const facility = await repository.findOne({
      where: {
        id: facilityId,
        managementHistoryList: {
          batch: {
            id: batchId,
          },
        },
      },
      relations: {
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
      },
    });
    return facility;
  }

  async findForUpdate(
    facilityId: string,
    batchId: string,
    repository: Repository<FacilityEntity> = this.facilityRepository,
  ): Promise<Facility | null> {
    // Load every history: saving a partial list detaches the missing ones.
    const facility = await repository.findOne({
      where: { id: facilityId, isDeleted: false },
      relations: {
        industry: true,
        managementHistoryList: {
          batch: true,
          account: true,
        },
        commandCenter: true,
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
      await lockTableColumns(manager, 'pessimistic_write');
      const stored = await manager.findOneOrFail(FacilityEntity, {
        select: { id: true, customValues: true },
        where: { id: facility.id },
        lock: { mode: 'pessimistic_write' },
      });
      applyBuiltinFields(facility, await facilityFields(manager));
      facility.customValues = await applyCustomValues(
        manager,
        'facility',
        facility.id,
        stored.customValues,
        customValues ?? {},
        facilityCustomValues,
        classificationRules,
        true,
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

  async softDelete(facilities: FacilityForDeletion[]) {
    const ids = facilities.map(({ id }) => id);
    await this.facilityRepository.manager.transaction(async (manager) => {
      await manager.save(
        FacilityEntity,
        ids.map((id) => ({ id, isDeleted: true })),
      );
      if (ids.length)
        await manager.delete(FacilityPlanImageEntity, { facilityId: In(ids) });
    });
    await Promise.all(ids.map((id) => this.planStorage?.removeFacility(id)));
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
