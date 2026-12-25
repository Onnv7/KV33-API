import { Injectable } from '@nestjs/common';
import { AccountRepository } from './account.repository';
import type { AccountStore } from '../application/account-port';
import type { AccountStatus } from '../../../shared/domain/enums';

@Injectable()
export class TypeOrmAccountStore implements AccountStore {
  constructor(private readonly accounts: AccountRepository) {}
  page(skip: number, take: number) {
    return this.accounts.findAndCount({
      skip,
      take,
      relations: { roles: true, profile: true },
    });
  }
  byId(id: string) {
    return this.accounts.findOne({
      where: { id },
      relations: { roles: true, profile: true },
    });
  }

  async setStatus(id: string, status: AccountStatus) {
    return (await this.accounts.update({ id }, { status })).affected !== 0;
  }
}
