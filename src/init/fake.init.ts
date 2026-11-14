import { Injectable, OnModuleInit } from '@nestjs/common';
import { AuthContextProvider } from '../provider/auth-context.provider';
import { AccountRepository } from '../repository/auth.repository';
import { RoleRepository } from '../repository/role.repository';
import { IndustryRepository } from '../repository/industry.repository';
import { FacilityClassificationRepository } from '../repository/facility-classification.repository';
import * as fs from 'fs';
import { FacilityRepository } from '../repository/facility.repository';
import * as bcrypt from 'bcrypt';
import { ErrorResponseData } from '../common/constant/response.constant';
import { AppError } from '../common/model/response-api.model';
import {
  BatchStatus,
  FacilityRecordStatus,
  FacilityClassification,
} from '../common/constant/enum.constant';
import { BatchRepository } from '../repository/batch.repository';

@Injectable()
export class FakeDataProvider implements OnModuleInit {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly roleRepository: RoleRepository,
    private readonly industryRepository: IndustryRepository,
    private readonly facilityRepository: FacilityRepository,
    private readonly batchRepository: BatchRepository,
    private readonly facilityClassificationRepository: FacilityClassificationRepository,
    private readonly authContextProvider: AuthContextProvider,
  ) {}
  async onModuleInit() {
    await this.seedAccounts();
    await this.seedBatches();
    await this.seedFacilities();
  }

  async seedBatches() {
    const filePath = './src/data/fake/batch.data.json';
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
    const filePath = './src/data/fake/facility.data.json';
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
        const classifications = facility.facilityClassificationList;

        if (
          new Set(classifications).size !== classifications.length ||
          (classifications.includes(
            FacilityClassification.APPENDIX_2_GROUP_1,
          ) &&
            classifications.includes(FacilityClassification.APPENDIX_2_GROUP_2))
        ) {
          console.log(
            'Lỗi ne',
            classifications.includes(
              FacilityClassification.APPENDIX_2_GROUP_1,
            ) &&
              classifications.includes(
                FacilityClassification.APPENDIX_2_GROUP_2,
              ),
            new Set(classifications).size !== classifications.length,
          );
          throw new AppError(ErrorResponseData.DATA_SEND_INVALID);
        }

        console.log('Create facility:', facility.name);

        const facilityClassificationList =
          await this.facilityClassificationRepository
            .findByNames(facility.facilityClassificationList)
            .then((result) => {
              if (!result || result.length === 0 || result.includes(null)) {
                throw new AppError(
                  ErrorResponseData.FACILITY_CLASSIFICATION_NOT_FOUND,
                );
              }
              return result;
            });
        const facilityEntity = this.facilityRepository.create({
          name: facility.name,
          ownerType: facility.ownerType,
          pc07RecordCode: facility.pc07RecordCode,
          commandCenterCode: facility.commandCenterCode,
          streetName: facility.streetName,
          neighborhood: facility.neighborhood,
          ward: facility.ward,
          establishedYear: facility.establishedYear,
          fireSafetyApprovalStatus: facility.fireSafetyApprovalStatus,
          facilityClassifications: facilityClassificationList,
          subjectToInsurance: facility.subjectToInsurance,
          facilityScale: {
            numberOfFloors: facility.numberOfFloors,
            totalArea: facility.totalArea,
            volume: facility.volume,
          },
          industry:
            industryList[Math.floor(Math.random() * industryList.length)],
          managementHistories: [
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
    const filePath = './src/data/fake/account.data.json';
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
}
