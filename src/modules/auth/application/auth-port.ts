import type { Role, AccountStatus } from '../../../shared/domain/enums';
import type { AccountDetails } from '../../account/application/account-port';
import type { PayloadToken, RefreshPayload } from '../domain/token-payload';

export type AuthFailure =
  | 'USERNAME_EXISTED'
  | 'USER_NOT_FOUND'
  | 'ACCOUNT_INACTIVE'
  | 'CREDENTIAL_WRONG'
  | 'NEW_PASSWORD_UNCHANGED'
  | 'OLD_PASSWORD_WRONG'
  | 'PRIMARY_ADMIN_PROTECTED'
  | 'UNAUTHORIZED';

export class AuthError extends Error {
  constructor(readonly reason: AuthFailure) {
    super(reason);
  }
}

export interface LoginAccount {
  username: string;
  password: string;
}

export interface LoginRequest extends LoginAccount {
  rememberMe?: boolean;
}

export interface ChangePassword {
  oldPassword: string;
  newPassword: string;
}

export interface CreateAccount extends AccountDetails {
  username: string;
}

export interface User extends LoginAccount {
  id: string;
  mustChangePassword: boolean;
  status: AccountStatus;
  role: { name: Role } | null;
}

export interface NewAccount extends LoginAccount {
  role: Role;
  profile: Omit<AccountDetails, 'role'>;
}

export interface AuthStore {
  exists(username: string): Promise<boolean>;
  login(username: string): Promise<User | null>;
  byId(id: string): Promise<User | null>;
  create(account: NewAccount): Promise<void>;
  changePassword(
    id: string,
    oldHash: string,
    newHash: string,
  ): Promise<boolean>;
  reset(id: string, password: string): Promise<boolean>;
}

export interface Passwords {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
  hashDefault(): Promise<string>;
  isDefault(password: string): boolean;
}

export interface Tokens {
  generateAccessToken(payload: PayloadToken): string;
  generateRefreshToken(
    payload: PayloadToken,
    rememberSeconds: number | null,
  ): string;
  verifyRefreshToken(token: string): RefreshPayload;
}
