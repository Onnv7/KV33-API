import {
  AuthError,
  type AuthStore,
  type Passwords,
  type Tokens,
  type LoginAccount,
  type CreateAccount,
  type ChangePassword,
} from './auth-port';
import { AccountStatus } from '../../../shared/domain/enums';
import type { PayloadToken } from '../domain/token-payload';

export class AuthService {
  constructor(
    private readonly store: AuthStore,
    private readonly passwords: Passwords,
    private readonly tokenAuthProvider: Tokens,
    private readonly currentId: () => string | undefined,
  ) {}

  async createAccount(body: CreateAccount) {
    const existedAccount = await this.store.exists(body.username);
    if (existedAccount) {
      throw new AuthError('USERNAME_EXISTED');
    }

    const hashedPassword = await this.passwords.hash(body.password);

    await this.store.create({
      username: body.username,
      password: hashedPassword,
      roles: body.roles,
      profile: {
        firstName: body.firstName,
        lastName: body.lastName,
        birthDate: body.birthDate,
        phoneNumber: body.phoneNumber,
        email: body.email,
      },
    });
  }

  async loginAccount(body: LoginAccount) {
    const accountEntity = await this.store.login(body.username);

    if (!accountEntity) {
      throw new AuthError('USER_NOT_FOUND');
    }
    if (accountEntity && accountEntity.status !== AccountStatus.ACTIVE) {
      throw new AuthError('ACCOUNT_INACTIVE');
    }
    const isPasswordValid = await this.passwords.compare(
      body.password,
      accountEntity.password,
    );
    if (!isPasswordValid) {
      throw new AuthError('CREDENTIAL_WRONG');
    }

    const accessTokenPayload: PayloadToken = {
      id: accountEntity.id,
      username: accountEntity.username,
      roles: accountEntity.roles.map((role) => role.name),
    };

    const dataResponse = {
      accessToken:
        this.tokenAuthProvider.generateAccessToken(accessTokenPayload),
      accountId: accountEntity.id,
      refreshToken:
        this.tokenAuthProvider.generateRefreshToken(accessTokenPayload),
    };
    return dataResponse;
  }

  async changePassword(body: ChangePassword, accountId: string) {
    const accountEntity = await this.store.active(accountId);

    if (!accountEntity) {
      throw new AuthError('USER_NOT_FOUND');
    }
    const currentAccountId = this.currentId();

    if (currentAccountId !== accountId) {
      throw new AuthError('FORBIDDEN');
    }

    const isOldPasswordValid = await this.passwords.compare(
      body.oldPassword,
      accountEntity.password,
    );
    if (!isOldPasswordValid) {
      throw new AuthError('CREDENTIAL_WRONG');
    }

    const hashedNewPassword = await this.passwords.hash(body.newPassword);
    accountEntity.password = hashedNewPassword;
    await this.store.save(accountEntity);
  }

  async resetPassword(accountId: string) {
    const password = await this.passwords.hashDefault();
    if (!(await this.store.reset(accountId, password))) {
      throw new AuthError('USER_NOT_FOUND');
    }
  }

  async refreshToken(refreshToken: string) {
    let accountId: string;
    try {
      accountId = this.tokenAuthProvider.verifyRefreshToken(refreshToken).id;
    } catch {
      throw new AuthError('UNAUTHORIZED');
    }
    // Read the account again so a lock or role change applies immediately.
    const account = await this.store.activeWithRoles(accountId);
    if (!account) throw new AuthError('UNAUTHORIZED');
    const accessTokenPayload: PayloadToken = {
      id: account.id,
      username: account.username,
      roles: account.roles.map((role) => role.name),
    };
    const dataResponse = {
      accessToken:
        this.tokenAuthProvider.generateAccessToken(accessTokenPayload),
      refreshToken:
        this.tokenAuthProvider.generateRefreshToken(accessTokenPayload),
    };
    return dataResponse;
  }
}
