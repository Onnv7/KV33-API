import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { assignSingleRoles } from './assign-single-role';
import { readSeed, type SeedAccount, type SeedField } from './seed-data';
import type { Role, FacilityAppendix } from '../../shared/domain/enums';
import { InspectionTypeEntity } from '../entities/inspection-type.entity';
import { WardEntity } from '../entities/ward.entity';
import { CoordinatingAgencyEntity } from '../entities/coordinating-agency.entity';
import { AccountRepository } from '../../modules/account/infrastructure/account.repository';
import * as bcrypt from 'bcrypt';
import { RoleRepository } from '../../modules/account/infrastructure/role.repository';
import { IndustryRepository } from '../../modules/industry/infrastructure/industry.repository';
import { FieldRepository } from '../../modules/industry/infrastructure/field.repository';
import { FacilityAppendixRepository } from '../../modules/facility/infrastructure/facility-appendix.repository';

@Injectable()
export class DataSeederProvider implements OnModuleInit {
  constructor(
    @Inject() private readonly roleRepository: RoleRepository,
    @Inject() private readonly accountRepository: AccountRepository,
    @Inject() private readonly industryRepository: IndustryRepository,
    @Inject() private readonly fieldRepository: FieldRepository,
    @Inject()
    private readonly facilityAppendixRepository: FacilityAppendixRepository,
  ) {}
  async onModuleInit() {
    await this.seedRoles();
    await assignSingleRoles(this.accountRepository.manager.connection);
    await this.seedAccounts();
    await this.seedIndustries();
    await this.seedAppendixFacilityList();
    await this.seedCoordinatingAgencies();
    await this.seedInspectionTypes();
    await this.seedWards();
  }

  async seedWards() {
    const wards = this.accountRepository.manager.getRepository(WardEntity);
    if (await wards.exists()) return;
    await wards.insert(
      readSeed<{ name: string }>('./src/database/seeds/data/ward.data.json'),
    );
  }

  async seedCoordinatingAgencies() {
    const agencies = this.accountRepository.manager.getRepository(
      CoordinatingAgencyEntity,
    );
    if (await agencies.exists()) return;
    await agencies.save(
      readSeed<{ name: string }>(
        './src/database/seeds/data/coordinating-agency.data.json',
      ),
    );
  }

  async seedInspectionTypes() {
    const types =
      this.accountRepository.manager.getRepository(InspectionTypeEntity);
    if (await types.exists()) return;
    await types.insert(
      readSeed<{ id: string; name: string }>(
        './src/database/seeds/data/inspection-type.data.json',
      ),
    );
  }

  async seedAppendixFacilityList() {
    const filePath = './src/database/seeds/data/appendix.data.json';
    const data = readSeed<{ name: FacilityAppendix }>(filePath);
    for (const appendix of data) {
      const appendixExisted = await this.facilityAppendixRepository.findOneBy({
        name: appendix.name,
      });
      if (appendixExisted) {
        continue;
      }
      await this.facilityAppendixRepository.save({
        name: appendix.name,
      });
    }
    console.log('Created facility appendix list');
  }

  async seedIndustries() {
    const filePath = './src/database/seeds/data/industry.data.json';
    const data = readSeed<SeedField>(filePath);
    for (const item of data) {
      let fieldExisted = await this.fieldRepository.findOneBy({
        name: item.field,
      });
      if (fieldExisted) {
        continue;
      } else {
        fieldExisted = await this.fieldRepository.save({
          name: item.field,
          code: item.code,
        });
      }
      for (const industry of item.industries) {
        const industryExisted = await this.industryRepository.findOneBy({
          name: industry.name,
        });

        if (!industryExisted) {
          await this.industryRepository.save({
            name: industry.name,
            code: industry.code,
            field: fieldExisted,
          });
        }
      }
    }
    console.log('Created industry list');
  }
  async seedRoles() {
    const filePath = './src/database/seeds/data/roles.data.json';
    const data = readSeed<{ name: Role }>(filePath);
    for (const role of data) {
      console.log('Create role:', role.name);
      const roleExisted = await this.roleRepository.findOneBy({
        name: role.name,
      });
      if (roleExisted) {
        continue;
      }
      await this.roleRepository.save({ name: role.name });
    }
  }

  async seedAccounts() {
    const filePath = './src/database/seeds/data/account.data.json';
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
        rank: account.rank ?? null,
        phoneNumber: account.phoneNumber ?? null,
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
