import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import {
  ChangePasswordDto,
  CreateAccountDto,
  LoginAccountDto,
} from '../presentation/auth.request';
import * as bcrypt from 'bcrypt';
import { AccountRepository } from '../../account/infrastructure/account.repository';
import { AppError } from '../../../shared/http/response.model';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { TokenAuthProvider } from '../infrastructure/jwt-token.provider';
import { PayloadToken } from '../domain/token-payload';
import {
  LoginAccountResponseData,
  RefreshTokenResponseData,
} from '../presentation/auth.response';
import { AccountStatus } from '../../../shared/domain/enums';
import {
  DEFAULT_PASSWORD_ACCOUNT_ENV,
  SALT_ROUNDS_ENV,
} from '../../../config/env.constant';

@Injectable()
export class AuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly accountRepository: AccountRepository,
    private readonly tokenAuthProvider: TokenAuthProvider,
    private readonly authContextProvider: AuthContextProvider,
  ) {}

  async createAccount(body: CreateAccountDto) {
    const existedAccount = await this.accountRepository.findOne({
      where: { username: body.username },
    });
    if (existedAccount) {
      throw new AppError(ErrorResponseData.USERNAME_EXISTED);
    }

    const saltRounds = Number(
      this.configService.getOrThrow<number>(SALT_ROUNDS_ENV),
    );
    const hashedPassword = await bcrypt.hash(body.password, saltRounds);

    const account = this.accountRepository.create({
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

    await this.accountRepository.save(account);
  }

  async loginAccount(
    body: LoginAccountDto,
  ): Promise<LoginAccountResponseData & { refreshToken: string }> {
    const accountEntity = await this.accountRepository.findOne({
      where: { username: body.username },
      relations: {
        roles: true,
      },
    });

    if (!accountEntity) {
      throw new AppError(ErrorResponseData.USER_NOT_FOUND);
    }
    if (accountEntity && accountEntity.status !== AccountStatus.ACTIVE) {
      throw new AppError(ErrorResponseData.ACCOUNT_INACTIVE);
    }
    const isPasswordValid = await bcrypt.compare(
      body.password,
      accountEntity.password,
    );
    if (!isPasswordValid) {
      throw new AppError(ErrorResponseData.CREDENTIAL_WRONG);
    }

    const accessTokenPayload: PayloadToken = {
      id: accountEntity.id,
      username: accountEntity.username,
      roles: accountEntity.roles.map((role) => role.name),
    };

    const dataResponse: LoginAccountResponseData & { refreshToken: string } = {
      accessToken:
        this.tokenAuthProvider.generateAccessToken(accessTokenPayload),
      accountId: accountEntity.id,
      refreshToken:
        this.tokenAuthProvider.generateRefreshToken(accessTokenPayload),
    };
    return dataResponse;
  }

  async changePassword(body: ChangePasswordDto, accountId: string) {
    const accountEntity = await this.accountRepository.findOne({
      where: { id: accountId, status: AccountStatus.ACTIVE },
    });

    if (!accountEntity) {
      throw new AppError(ErrorResponseData.USER_NOT_FOUND);
    }
    const currentAccountId =
      this.authContextProvider.getAuthContext()?.user?.id;

    if (currentAccountId !== accountId) {
      throw new AppError(ErrorResponseData.FORBIDDEN);
    }

    const isOldPasswordValid = await bcrypt.compare(
      body.oldPassword,
      accountEntity.password,
    );
    if (!isOldPasswordValid) {
      throw new AppError(ErrorResponseData.CREDENTIAL_WRONG);
    }

    const saltRounds = Number(
      this.configService.getOrThrow<number>(SALT_ROUNDS_ENV),
    );

    const hashedNewPassword = await bcrypt.hash(body.newPassword, saltRounds);
    accountEntity.password = hashedNewPassword;
    await this.accountRepository.save(accountEntity);
  }

  async resetPassword(accountId: string): Promise<void> {
    const saltRounds = Number(
      this.configService.getOrThrow<number>(SALT_ROUNDS_ENV),
    );
    const newPassword = this.configService.getOrThrow<string>(
      DEFAULT_PASSWORD_ACCOUNT_ENV,
    );

    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    const result = await this.accountRepository.update(
      { id: accountId },
      { password: hashedPassword },
    );

    if (result.affected === 0) {
      throw new AppError(ErrorResponseData.USER_NOT_FOUND);
    }
  }

  async refreshToken(
    refreshToken: string,
  ): Promise<RefreshTokenResponseData & { refreshToken: string }> {
    let accountId: string;
    try {
      accountId = this.tokenAuthProvider.verifyRefreshToken(refreshToken).id;
    } catch {
      throw new AppError(ErrorResponseData.UNAUTHORIZED);
    }
    // Read the account again so a lock or role change applies immediately.
    const account = await this.accountRepository.findOne({
      where: { id: accountId, status: AccountStatus.ACTIVE },
      relations: { roles: true },
    });
    if (!account) throw new AppError(ErrorResponseData.UNAUTHORIZED);
    const accessTokenPayload: PayloadToken = {
      id: account.id,
      username: account.username,
      roles: account.roles.map((role) => role.name),
    };
    const dataResponse: RefreshTokenResponseData & { refreshToken: string } = {
      accessToken:
        this.tokenAuthProvider.generateAccessToken(accessTokenPayload),
      refreshToken:
        this.tokenAuthProvider.generateRefreshToken(accessTokenPayload),
    };
    return dataResponse;
  }
}
