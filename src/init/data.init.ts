import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import { AccountRepository } from '../repository/auth.repository';
import * as bcrypt from 'bcrypt';
import { RoleRepository } from '../repository/role.repository';
import { IndustryRepository } from '../repository/industry.repository';
import { FieldRepository } from '../repository/field.repository';
import { FacilityClassificationRepository } from '../repository/facility-classification.repository';

@Injectable()
export class DataSeederProvider implements OnModuleInit {
  constructor(
    @Inject() private readonly roleRepository: RoleRepository,
    @Inject() private readonly accountRepository: AccountRepository,
    @Inject() private readonly industryRepository: IndustryRepository,
    @Inject() private readonly fieldRepository: FieldRepository,
    @Inject()
    private readonly facilityClassificationRepository: FacilityClassificationRepository,
  ) {}
  async onModuleInit() {
    await this.seedRoles();
    await this.seedAccounts();
    await this.seedIndustries();
    await this.seedFacilityClassifications();
  }

  async seedFacilityClassifications() {
    const filePath = './src/data/facility-classification.data.json';
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    for (const classification of data) {
      const classificationExisted =
        await this.facilityClassificationRepository.findOneBy({
          name: classification.name,
        });
      if (classificationExisted) {
        continue;
      }
      await this.facilityClassificationRepository.save({
        name: classification.name,
      });
    }
    console.log('Created facility classification list');
  }

  async seedIndustries() {
    const filePath = './src/data/industry.data.json';
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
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
    const filePath = './src/data/roles.data.json';
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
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
    const filePath = './src/data/account.data.json';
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
