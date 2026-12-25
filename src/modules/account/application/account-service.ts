import {
  AccountError,
  type AccountRecord,
  type AccountStore,
} from './account-port';
import type { AccountStatus } from '../../../shared/domain/enums';

function summary({ id, username, roles, profile, createdAt }: AccountRecord) {
  return {
    id,
    username,
    roles: roles?.map((role) => role.name),
    firstName: profile.firstName,
    lastName: profile.lastName,
    createdAt,
  };
}

export class AccountService {
  constructor(private readonly store: AccountStore) {}

  async getAllAccounts({ page, pageSize }: { page: number; pageSize: number }) {
    const [accounts, total] = await this.store.page(
      (page - 1) * pageSize,
      pageSize,
    );
    return {
      totalPages: Math.ceil(total / pageSize),
      accountList: accounts.map(summary),
    };
  }

  async getAccountById(id: string) {
    const account = await this.store.byId(id);
    if (!account) throw new AccountError('missing');
    const { phoneNumber, email, birthDate } = account.profile;
    const { createdAt, ...fields } = summary(account);
    return {
      ...fields,
      phoneNumber,
      email,
      birthDate,
      status: account.status,
      createdAt,
    };
  }

  async updateAccountStatus(id: string, { status }: { status: AccountStatus }) {
    if (!(await this.store.setStatus(id, status)))
      throw new AccountError('missing');
  }
}
