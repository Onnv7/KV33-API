import { ErrorResponseData } from '../../../shared/domain/errors';
import type { Role, AccountStatus } from '../../../shared/domain/enums';
import type { PayloadToken } from '../domain/token-payload';

export type AuthFailure =
  | 'USERNAME_EXISTED'
  | 'USER_NOT_FOUND'
  | 'ACCOUNT_INACTIVE'
  | 'CREDENTIAL_WRONG'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED';

export class AuthError extends Error {
  constructor(readonly reason: AuthFailure) {
    super(reason);
  }
  get errorData() {
    return ErrorResponseData[this.reason];
  }
}

export interface LoginAccount {
  username: string;
  password: string;
}

export interface ChangePassword {
  oldPassword: string;
  newPassword: string;
}

export interface CreateAccount extends LoginAccount {
  roles: { name: Role }[];
  firstName: string;
  lastName: string;
  birthDate: Date;
  phoneNumber: string;
  email: string;
}

export interface User extends LoginAccount {
  id: string;
  status: AccountStatus;
  roles: { name: Role }[];
}

export type NewAccount = Pick<
  CreateAccount,
  'username' | 'password' | 'roles'
> & { profile: Omit<CreateAccount, 'username' | 'password' | 'roles'> };

export interface AuthStore {
  exists(username: string): Promise<boolean>;
  login(username: string): Promise<User | null>;
  active(id: string): Promise<User | null>;
  activeWithRoles(id: string): Promise<User | null>;
  create(account: NewAccount): Promise<void>;
  save(account: User): Promise<void>;
  reset(id: string, password: string): Promise<boolean>;
}

export interface Passwords {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
  hashDefault(): Promise<string>;
}

export interface Tokens {
  generateAccessToken(payload: PayloadToken): string;
  generateRefreshToken(payload: PayloadToken): string;
  verifyRefreshToken(token: string): PayloadToken;
}
