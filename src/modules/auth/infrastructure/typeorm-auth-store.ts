import { Injectable } from '@nestjs/common';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { AccountStatus } from '../../../shared/domain/enums';
import type { AuthStore, NewAccount, User } from '../application/auth-port';

@Injectable()
export class TypeOrmAuthStore implements AuthStore {
  constructor(private readonly accounts: AccountRepository) {}

  async exists(username: string) {
    return !!(await this.accounts.findOne({ where: { username } }));
  }
  login(username: string) {
    return this.accounts.findOne({
      where: { username },
      relations: { roles: true },
    });
  }
  active(id: string) {
    return this.accounts.findOne({
      where: { id, status: AccountStatus.ACTIVE },
    });
  }
  activeWithRoles(id: string) {
    return this.accounts.findOne({
      where: { id, status: AccountStatus.ACTIVE },
      relations: { roles: true },
    });
  }

  async create(account: NewAccount) {
    await this.accounts.save(this.accounts.create(account));
  }

  async save(account: User) {
    await this.accounts.save(account);
  }

  async reset(id: string, password: string) {
    return (await this.accounts.update({ id }, { password })).affected !== 0;
  }
}
