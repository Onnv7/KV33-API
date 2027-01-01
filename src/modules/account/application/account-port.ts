import type { ImportAccountRow, ImportCheckRow } from './account-import';
import type { AccountStatus, Role } from '../../../shared/domain/enums';
import type { ProfileUpdate } from '../../profile/application/profile-port';
import type {
  AdminProtectionFailure,
  RoleOrStatusChange,
} from '../domain/account-rules';

export type AccountFailure =
  'missing' | 'usernameTaken' | AdminProtectionFailure;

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
    phoneNumber: string | null;
    rank: string | null;
    email: string | null;
    birthDate: Date | string | null;
  } | null;
}

export interface AccountFilters {
  keyword?: string;
  role?: Role;
  status?: AccountStatus;
}

export interface AccountDetails extends ProfileUpdate {
  firstName: string;
  lastName: string;
  role: Role;
}

export interface AccountEdit extends AccountDetails {
  username?: string;
}

export interface AccountChange extends RoleOrStatusChange {
  username?: string;
  profile?: Omit<AccountDetails, 'role'>;
}

export interface AccountStore {
  checkImport(rows: ImportAccountRow[]): Promise<ImportCheckRow[]>;
  importRows(
    actorId: string,
    rows: ImportAccountRow[],
    password: () => Promise<string>,
  ): Promise<{ created: number; updated: number }>;
  page(
    offset: number,
    limit: number,
    filters: AccountFilters,
  ): Promise<[AccountRecord[], number]>;
  byId(id: string): Promise<AccountRecord | null>;
  change(actorId: string, id: string, change: AccountChange): Promise<void>;
}
