import type { Passwords } from '../../auth/application/auth-port';
import {
  AccountImportError,
  assertImportRows,
  normalizeImportRow,
} from './account-import';
import type { AccountStatus } from '../../../shared/domain/enums';
import {
  AccountError,
  type AccountEdit,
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
    rank: profile?.rank ?? null,
    status,
    createdAt,
  };
}

export class AccountService {
  constructor(
    private readonly store: AccountStore,
    private readonly passwords?: Pick<Passwords, 'hashDefault'>,
  ) {}

  async checkImport(rows: unknown) {
    assertImportRows(rows);
    return this.store.checkImport(rows.map(normalizeImportRow));
  }

  async importAccounts(actorId: string, rows: unknown) {
    assertImportRows(rows);
    const normalized = rows.map(normalizeImportRow);
    const checks = await this.store.checkImport(normalized);
    const errors = checks
      .filter((item) => item.error)
      .map(({ row, error }) => ({ row, message: error }));
    if (errors.length) throw new AccountImportError(errors);
    if (!this.passwords) throw new Error('Passwords provider missing');
    return this.store.importRows(actorId, normalized, () =>
      this.passwords.hashDefault(),
    );
  }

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
    { role, username, ...profile }: AccountEdit,
  ) {
    await this.store.change(actorId, id, { role, username, profile });
  }

  async updateAccountStatus(
    actorId: string,
    id: string,
    { status }: { status: AccountStatus },
  ) {
    await this.store.change(actorId, id, { status });
  }
}
