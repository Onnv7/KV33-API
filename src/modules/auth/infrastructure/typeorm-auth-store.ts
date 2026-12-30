import { Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { AccountStatus } from '../../../shared/domain/enums';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { RoleRepository } from '../../account/infrastructure/role.repository';
import { profileContactColumns } from '../../profile/infrastructure/profile-contact-columns';
import {
  AuthError,
  type AuthStore,
  type NewAccount,
} from '../application/auth-port';

@Injectable()
export class TypeOrmAuthStore implements AuthStore {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly roles: RoleRepository,
  ) {}

  exists(username: string) {
    return this.accounts.existsBy({ username });
  }

  login(username: string) {
    return this.accounts.findOne({
      where: { username },
      relations: { role: true },
    });
  }

  byId(id: string) {
    return this.accounts.findOne({
      where: { id },
      relations: { role: true },
    });
  }

  async create({ username, password, role: roleName, profile }: NewAccount) {
    const role = await this.roles.findOneByOrFail({ name: roleName });
    const account = this.accounts.create({
      username,
      password,
      mustChangePassword: true,
      role,
      profile: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        ...profileContactColumns(profile),
      },
    });
    try {
      await this.accounts.save(account);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === 'ER_DUP_ENTRY'
      ) {
        throw new AuthError('USERNAME_EXISTED');
      }
      throw error;
    }
  }

  async changePassword(id: string, oldHash: string, newHash: string) {
    const result = await this.accounts.update(
      { id, status: AccountStatus.ACTIVE, password: oldHash },
      { password: newHash, mustChangePassword: false },
    );
    return result.affected === 1;
  }

  async reset(id: string, password: string) {
    return (
      (
        await this.accounts.update(
          { id },
          { password, mustChangePassword: true },
        )
      ).affected !== 0
    );
  }
}
