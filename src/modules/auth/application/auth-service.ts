import {
  AuthError,
  type AuthStore,
  type Passwords,
  type Tokens,
  type LoginRequest,
  type CreateAccount,
  type ChangePassword,
} from './auth-port';
import { AccountStatus } from '../../../shared/domain/enums';
import { checkAdminPasswordReset } from '../../account/domain/account-rules';
import {
  REMEMBER_LOGIN_SECONDS,
  type PayloadToken,
} from '../domain/token-payload';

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

    const hashedPassword = await this.passwords.hashDefault();

    await this.store.create({
      username: body.username,
      password: hashedPassword,
      role: body.role,
      profile: {
        firstName: body.firstName,
        lastName: body.lastName,
        birthDate: body.birthDate,
        phoneNumber: body.phoneNumber,
        rank: body.rank,
        email: body.email,
      },
    });
  }

  async loginAccount(body: LoginRequest) {
    const accountEntity = await this.store.login(body.username);

    if (!accountEntity) {
      throw new AuthError('USER_NOT_FOUND');
    }
    if (accountEntity.status !== AccountStatus.ACTIVE) {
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
      role: accountEntity.role?.name ?? null,
    };

    return {
      accountId: accountEntity.id,
      mustChangePassword: accountEntity.mustChangePassword,
      ...this.issueTokens(
        accessTokenPayload,
        body.rememberMe ? REMEMBER_LOGIN_SECONDS : null,
      ),
    };
  }

  async changePassword(body: ChangePassword) {
    const accountId = this.currentId();
    if (!accountId) throw new AuthError('UNAUTHORIZED');

    const account = await this.store.byId(accountId);
    if (!account) throw new AuthError('USER_NOT_FOUND');
    if (account.status !== AccountStatus.ACTIVE)
      throw new AuthError('ACCOUNT_INACTIVE');

    const isOldPasswordValid = await this.passwords.compare(
      body.oldPassword,
      account.password,
    );
    if (!isOldPasswordValid) {
      throw new AuthError('OLD_PASSWORD_WRONG');
    }

    if (
      body.newPassword === body.oldPassword ||
      this.passwords.isDefault(body.newPassword)
    ) {
      throw new AuthError('NEW_PASSWORD_UNCHANGED');
    }

    const hashedNewPassword = await this.passwords.hash(body.newPassword);
    if (
      !(await this.store.changePassword(
        accountId,
        account.password,
        hashedNewPassword,
      ))
    ) {
      throw new AuthError('CREDENTIAL_WRONG');
    }
  }

  async resetPassword(accountId: string) {
    const actorId = this.currentId();
    if (!actorId) throw new AuthError('UNAUTHORIZED');

    const target = await this.store.byId(accountId);
    if (!target) throw new AuthError('USER_NOT_FOUND');
    if (checkAdminPasswordReset(actorId, target)) {
      throw new AuthError('PRIMARY_ADMIN_PROTECTED');
    }

    const password = await this.passwords.hashDefault();
    if (!(await this.store.reset(accountId, password))) {
      throw new AuthError('USER_NOT_FOUND');
    }
  }

  async refreshToken(refreshToken: string) {
    let accountId: string;
    let rememberSeconds: number | null;
    try {
      const verified = this.tokenAuthProvider.verifyRefreshToken(refreshToken);
      accountId = verified.id;
      rememberSeconds = verified.remember
        ? verified.exp - Math.floor(Date.now() / 1000)
        : null;
    } catch {
      throw new AuthError('UNAUTHORIZED');
    }
    if (typeof accountId !== 'string' || !accountId)
      throw new AuthError('UNAUTHORIZED');
    if (rememberSeconds !== null && !(rememberSeconds > 0))
      throw new AuthError('UNAUTHORIZED');

    const account = await this.store.byId(accountId);
    if (!account || account.status !== AccountStatus.ACTIVE) {
      throw new AuthError('UNAUTHORIZED');
    }
    const accessTokenPayload: PayloadToken = {
      id: account.id,
      username: account.username,
      role: account.role?.name ?? null,
    };
    return this.issueTokens(accessTokenPayload, rememberSeconds);
  }

  private issueTokens(payload: PayloadToken, rememberSeconds: number | null) {
    return {
      accessToken: this.tokenAuthProvider.generateAccessToken(payload),
      refreshToken: this.tokenAuthProvider.generateRefreshToken(
        payload,
        rememberSeconds,
      ),
      refreshMaxAgeSeconds: rememberSeconds,
    };
  }
}
