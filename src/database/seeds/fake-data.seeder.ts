import { Injectable, OnModuleInit } from '@nestjs/common';
import { AuthContextProvider } from '../../shared/auth-context/auth-context.provider';
import { AccountRepository } from '../../modules/account/infrastructure/account.repository';
import { RoleRepository } from '../../modules/account/infrastructure/role.repository';
import { IndustryRepository } from '../../modules/industry/infrastructure/industry.repository';
import { FacilityAppendixRepository } from '../../modules/facility/infrastructure/facility-appendix.repository';
import * as fs from 'fs';
import { FacilityRepository } from '../../modules/facility/infrastructure/facility.repository';
import * as bcrypt from 'bcrypt';
import { ErrorResponseData } from '../../shared/http/constants/response.constant';
import { AppError } from '../../shared/http/response.model';
import {
  BatchStatus,
  FacilityRecordStatus,
  FacilityAppendix,
  InspectionType,
} from '../../shared/domain/enums';
import { BatchRepository } from '../../modules/batch/infrastructure/batch.repository';
import { InspectionRepository } from '../../modules/inspection/infrastructure/inspection.repository';
import { AccountEntity } from '../entities/account.entity';
import { FacilityEntity } from '../entities/facility.entity';

@Injectable()
export class FakeDataProvider implements OnModuleInit {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly roleRepository: RoleRepository,
    private readonly industryRepository: IndustryRepository,
    private readonly facilityRepository: FacilityRepository,
    private readonly batchRepository: BatchRepository,
    private readonly facilityAppendixRepository: FacilityAppendixRepository,
    private readonly authContextProvider: AuthContextProvider,
    private readonly inspectionRepository: InspectionRepository,
  ) {}
  async onModuleInit() {
    await this.seedAccounts();
    await this.seedBatches();
    await this.seedFacilities();
    if (
      process.env.SEED_FAKE_INSPECTIONS === 'true' &&
      (await this.inspectionRepository.count()) === 0
    ) {
      await this.seedInspectionSchedule();
    }
  }

  async seedBatches() {
    const filePath = './src/database/seeds/data/fake/batch.data.json';
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    for (const batch of data) {
      const batchExisted = await this.batchRepository.findOneBy({
        name: batch.name,
      });
      if (batchExisted) {
        continue;
      }
      await this.batchRepository.save({
        name: batch.name,
        status: BatchStatus.OPEN,
      });
    }
    console.log('Created batch list');
  }

  async seedFacilities() {
    const filePath = './src/database/seeds/data/fake/facility.data.json';
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const industryList = await this.industryRepository.find();
    const accountList = await this.accountRepository.find({
      relations: {
        roles: true,
      },
    });
    for (const facility of data) {
      try {
        const randomAccount =
          accountList[Math.floor(Math.random() * accountList.length)];
        this.authContextProvider.setAuthContext({
          user: {
            id: randomAccount.id,
            username: randomAccount.username,
            roles: randomAccount.roles?.map((role) => role.name),
          },
        });
        // Implement facility seeding logic here
        const batchOpening = await this.batchRepository
          .findOne({
            where: { status: BatchStatus.OPEN },
          })
          .then((result) => {
            if (!result) {
              throw new AppError(ErrorResponseData.BATCH_NOT_FOUND);
            }
            return result;
          });
        const appendixList = facility.facilityAppendixList;

        if (
          new Set(appendixList).size !== appendixList.length ||
          (appendixList.includes(FacilityAppendix.APPENDIX_2_GROUP_1) &&
            appendixList.includes(FacilityAppendix.APPENDIX_2_GROUP_2))
        ) {
          console.log(
            'Lỗi ne',
            appendixList.includes(FacilityAppendix.APPENDIX_2_GROUP_1) &&
              appendixList.includes(FacilityAppendix.APPENDIX_2_GROUP_2),
            new Set(appendixList).size !== appendixList.length,
          );
          throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
        }

        console.log('Create facility:', facility.name);

        const facilityAppendixList = await this.facilityAppendixRepository
          .findByNames(facility.facilityAppendixList)
          .then((result) => {
            if (!result || result.length === 0 || result.includes(null)) {
              throw new AppError(ErrorResponseData.APPENDIX_FACILITY_NOT_FOUND);
            }
            return result;
          });
        const facilityEntity = this.facilityRepository.create({
          name: facility.name,
          ownerType: facility.ownerType,
          pc07RecordCode: facility.pc07RecordCode,
          commandCenter: {
            code: facility.commandCenter.code,
            isDbDeclared: facility.commandCenter.isDbDeclared,
            isTransmissionCommitted:
              facility.commandCenter.isTransmissionCommitted,
            hasInstalledTransmission:
              facility.commandCenter.hasInstalledTransmission,
          },
          streetName: facility.streetName,
          neighborhood: facility.neighborhood,
          ward: facility.ward,
          establishedYear: facility.establishedYear,
          fireSafetyApprovalStatus: facility.fireSafetyApprovalStatus,
          facilityAppendixList: facilityAppendixList,
          facilityScale: {
            numberOfFloors: facility.numberOfFloors,
            totalArea: facility.totalArea,
            volume: facility.volume,
          },
          industry:
            industryList[Math.floor(Math.random() * industryList.length)],
          managementHistoryList: [
            {
              batch: batchOpening,
              facilityRecordStatus: FacilityRecordStatus.ACTIVE,
              account: randomAccount,
            },
          ],
        });
        await this.facilityRepository.save(facilityEntity);
      } catch (error: any) {
        console.error('Error seeding facility:', error);
      }
    }
    console.log('Created facility successfully');
  }
  async seedAccounts() {
    const filePath = './src/database/seeds/data/fake/account.data.json';
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    for (const account of data) {
      const accountExisted = await this.accountRepository.findOne({
        where: { username: account.username },
      });
      if (accountExisted) {
        continue;
      }
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(account.password, saltRounds);
      console.log('Create account:', account.username);
      const roleEntityList = [];
      for (const roleName of account.roles) {
        const roleEntity = await this.roleRepository.findOneBy({
          name: roleName,
        });
        if (roleEntity) {
          roleEntityList.push(roleEntity);
        }
      }
      const profileEntity = {
        firstName: account.firstName,
        lastName: account.lastName,
      };

      await this.accountRepository.save({
        ...account,
        password: hashedPassword,
        roles: roleEntityList,
        profile: profileEntity,
      });
    }
  }
  async seedInspectionSchedule(): Promise<void> {
    const accounts = await this.accountRepository.find({
      relations: {
        facilityList: true,
      },
    });

    const eligibleAccounts = accounts.filter(
      (account) => account.facilityList?.length,
    );

    if (!eligibleAccounts.length) {
      return;
    }

    const targetAccount = eligibleAccounts.find(
      (account) => account.username === 'nva6112002',
    );

    if (targetAccount) {
      await this.createRandomInspections(targetAccount, 50);
    }

    // Tạo thêm lịch cho các account khác
    const otherAccounts = eligibleAccounts.filter(
      (account) => account.username !== 'nva6112002',
    );

    if (otherAccounts.length) {
      await this.createRandomInspectionsFromAccounts(otherAccounts, 100);
    }
  }

  private async createRandomInspections(
    account: AccountEntity,
    count: number,
  ): Promise<void> {
    for (let i = 0; i < count; i++) {
      const facility =
        account.facilityList[
          Math.floor(Math.random() * account.facilityList.length)
        ];

      await this.createRandomInspection(account, facility);
    }
  }

  private async createRandomInspectionsFromAccounts(
    accounts: AccountEntity[],
    count: number,
  ): Promise<void> {
    for (let i = 0; i < count; i++) {
      const account = accounts[Math.floor(Math.random() * accounts.length)];
      const facility =
        account.facilityList[
          Math.floor(Math.random() * account.facilityList.length)
        ];

      await this.createRandomInspection(account, facility);
    }
  }

  private async createRandomInspection(
    account: AccountEntity,
    facility: FacilityEntity,
  ): Promise<void> {
    const rescheduleCount = Math.random() < 0.5 ? 1 : 2;

    const inspectionRescheduleList = Array.from(
      { length: rescheduleCount },
      () => ({
        date: this.randomDateWithinDays(40),
      }),
    );

    const latestInspectionDate = new Date(
      Math.max(
        ...inspectionRescheduleList.map((reschedule) =>
          reschedule.date.getTime(),
        ),
      ),
    );

    const reportedAt =
      Math.random() < 0.5 ? null : this.randomDateAfter(latestInspectionDate);

    await this.inspectionRepository.save({
      account,
      facility,
      type: InspectionType.PERIODIC,
      reportedAt,
      inspectionRescheduleList,
    });
  }

  private randomDateWithinDays(days: number): Date {
    const now = new Date();
    const rangeInMs = days * 24 * 60 * 60 * 1000;
    const offsetInMs = (Math.random() * 2 - 1) * rangeInMs;

    return new Date(now.getTime() + offsetInMs);
  }

  private randomDateAfter(date: Date): Date {
    const daysAfter = Math.floor(Math.random() * 30) + 1;
    return new Date(date.getTime() + daysAfter * 24 * 60 * 60 * 1000);
  }
}
