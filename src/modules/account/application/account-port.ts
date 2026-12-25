import type { AccountStatus, Role } from '../../../shared/domain/enums';

export type AccountFailure = 'missing';

export class AccountError extends Error {
  constructor(readonly reason: AccountFailure) {
    super(reason);
  }
}

export interface AccountRecord {
  id: string;
  username: string;
  role: { name: Role } | null;
  createdAt: Date;
  status: AccountStatus;
  profile: {
    firstName: string;
    lastName: string;
    phoneNumber: string;
    email: string;
    birthDate: Date;
  };
}

export interface AccountStore {
  page(offset: number, limit: number): Promise<[AccountRecord[], number]>;
  byId(id: string): Promise<AccountRecord | null>;
  setStatus(id: string, status: AccountStatus): Promise<boolean>;
}
