import type { AccountStatus } from '../../../shared/domain/enums';
import {
  AccountError,
  type AccountDetails,
  type AccountFilters,
  type AccountRecord,
  type AccountStore,
} from './account-port';

function summary({
  id,
  username,
  role,
  profile,
  status,
  createdAt,
}: AccountRecord) {
  return {
    id,
    username,
    role: role?.name ?? null,
    firstName: profile?.firstName ?? null,
    lastName: profile?.lastName ?? null,
    email: profile?.email ?? null,
    phoneNumber: profile?.phoneNumber ?? null,
    status,
    createdAt,
  };
}

export class AccountService {
  constructor(private readonly store: AccountStore) {}

  async getAllAccounts({
    page,
    pageSize,
    keyword,
    role,
    status,
  }: { page: number; pageSize: number } & AccountFilters) {
    const [accounts, totalItems] = await this.store.page(
      (page - 1) * pageSize,
      pageSize,
      { keyword, role, status },
    );
    return {
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
      accountList: accounts.map(summary),
    };
  }

  async getAccountById(id: string) {
    const account = await this.store.byId(id);
    if (!account) throw new AccountError('missing');
    return {
      ...summary(account),
      birthDate: account.profile?.birthDate ?? null,
    };
  }

  async updateAccount(
    actorId: string,
    id: string,
    { role, ...profile }: AccountDetails,
  ) {
    await this.store.change(actorId, id, { role, profile });
  }

  async updateAccountStatus(
    actorId: string,
    id: string,
    { status }: { status: AccountStatus },
  ) {
    await this.store.change(actorId, id, { status });
  }
}
