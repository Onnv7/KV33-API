import { seedInspectionSchedule } from './fake-inspections.seeder';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { AuthContextProvider } from '../../shared/auth-context/auth-context.provider';
import { AccountRepository } from '../../modules/account/infrastructure/account.repository';
import { RoleRepository } from '../../modules/account/infrastructure/role.repository';
import { IndustryRepository } from '../../modules/industry/infrastructure/industry.repository';
import { FacilityAppendixRepository } from '../../modules/facility/infrastructure/facility-appendix.repository';
import { readSeed, type SeedAccount, type SeedFacility } from './seed-data';
import { FacilityRepository } from '../../modules/facility/infrastructure/facility.repository';
import * as bcrypt from 'bcrypt';
import { ErrorResponseData } from '../../shared/http/constants/response.constant';
import { AppError } from '../../shared/http/response.model';
import {
  AccountStatus,
  BatchStatus,
  FacilityRecordStatus,
  FacilityAppendix,
  Role,
} from '../../shared/domain/enums';
import { BatchRepository } from '../../modules/batch/infrastructure/batch.repository';
import { InspectionRepository } from '../../modules/inspection/infrastructure/inspection.repository';

@Injectable()
export class FakeDataProvider implements OnApplicationBootstrap {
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
  async onApplicationBootstrap() {
    await this.seedAccounts();
    await this.seedBatches();
    await this.seedFacilities();
    if (
      process.env.SEED_FAKE_INSPECTIONS === 'true' &&
      (await this.inspectionRepository.count()) === 0
    ) {
      await seedInspectionSchedule(this.inspectionRepository);
    }
  }

  async seedBatches() {
    const filePath = './src/database/seeds/data/fake/batch.data.json';
    const data = readSeed<{ name: string }>(filePath);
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
    const data = readSeed<SeedFacility>(filePath);
    const industryList = await this.industryRepository.find();
    const officerList = await this.accountRepository.find({
      where: {
        status: AccountStatus.ACTIVE,
        role: { name: Role.INSPECTION_OFFICER },
      },
      relations: {
        role: true,
      },
    });
    for (const facility of data) {
      try {
        const facilityExisted = await this.facilityRepository.existsBy({
          pc07RecordCode: facility.pc07RecordCode,
        });
        if (facilityExisted) continue;

        const randomAccount =
          officerList[Math.floor(Math.random() * officerList.length)];
        this.authContextProvider.setAuthContext({
          user: {
            id: randomAccount.id,
            username: randomAccount.username,
            role: randomAccount.role?.name ?? null,
          },
        });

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
            'Invalid facility appendices',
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
              facilityRecordStatus: FacilityRecordStatus.NEW,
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
    const data = readSeed<SeedAccount>(filePath);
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
      const role = await this.roleRepository.findOneByOrFail({
        name: account.role,
      });
      const profileEntity = {
        firstName: account.firstName,
        lastName: account.lastName,
      };

      await this.accountRepository.save({
        ...account,
        password: hashedPassword,
        role,
        profile: profileEntity,
      });
    }
  }
}
