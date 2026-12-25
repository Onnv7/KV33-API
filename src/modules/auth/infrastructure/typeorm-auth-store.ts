import { Injectable } from '@nestjs/common';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { RoleRepository } from '../../account/infrastructure/role.repository';
import { AccountStatus } from '../../../shared/domain/enums';
import type { AuthStore, NewAccount, User } from '../application/auth-port';

@Injectable()
export class TypeOrmAuthStore implements AuthStore {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly roles: RoleRepository,
  ) {}

  async exists(username: string) {
    return !!(await this.accounts.findOne({ where: { username } }));
  }
  login(username: string) {
    return this.accounts.findOne({
      where: { username },
      relations: { role: true },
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
      relations: { role: true },
    });
  }

  async create(account: NewAccount) {
    const role = await this.roles.findOneByOrFail({ name: account.role });
    await this.accounts.save(this.accounts.create({ ...account, role }));
  }

  async save(account: User) {
    await this.accounts.save(account);
  }

  async reset(id: string, password: string) {
    return (await this.accounts.update({ id }, { password })).affected !== 0;
  }
}
