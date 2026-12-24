import { Injectable } from '@nestjs/common';
import { ExcelProvider } from '../../../provider/excel.provider';
import { FacilityRepository } from '../../../repository/facility.repository';
import { AccountRepository } from '../../../repository/auth.repository';
import { IndustryRepository } from '../../../repository/industry.repository';
import { BatchRepository } from '../../../repository/batch.repository';
import { FacilityAppendixRepository } from '../../../repository/facility-appendix.repository';
import {
  BatchStatus,
  type FacilityAppendix,
} from '../../../common/constant/enum.constant';
import { In } from 'typeorm';
import type {
  Facility,
  FacilityForDeletion,
  FacilityQuery,
  FacilityStore,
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
    private readonly excelProvider: ExcelProvider,
  ) {}

  async findAccount(id: string) {
    return await this.accountRepository.findOneBy({ id });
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

  async saveCreated(data: NewFacility): Promise<Facility> {
    return await this.facilityRepository.save(data);
  }

  async saveList(data: NewFacility[]) {
    await this.facilityRepository.save(data);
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
    const facility = await this.facilityRepository.findOne({
      where: {
        id: facilityId,
        isDeleted: false,
        managementHistoryList: {
          batch: {
            id: batchId,
            status: BatchStatus.OPEN,
          },
        },
      },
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
    return facility;
  }

  async save(facility: Facility) {
    await this.facilityRepository.save(facility);
  }

  async findForDeletion(facilityId: string): Promise<FacilityForDeletion> {
    const facility =
      await this.facilityRepository.findOneOrFailByIdWithOpenedBatch(
        facilityId,
        false,
        {
          managementHistoryList: { account: true },
          penaltyList: true,
          inspectionList: true,
        },
      );

    return facility;
  }

  // One save call keeps the whole deletion in a single transaction.
  async softDelete(facilities: FacilityForDeletion[]) {
    await this.facilityRepository.save(
      facilities.map((facility) => ({ ...facility, isDeleted: true })),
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
    return await this.excelProvider.readDataSheet(buffer);
  }
}
