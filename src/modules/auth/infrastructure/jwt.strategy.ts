import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWT_ACCESS_TOKEN_SECRET_ENV } from '../../../config/env.constant';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import type { PayloadToken } from '../domain/token-payload';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { AccountStatus } from '../../../shared/domain/enums';
import { AccountRepository } from '../../account/infrastructure/account.repository';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly authContextProvider: AuthContextProvider,
    @Inject(AccountRepository)
    private readonly accounts: Pick<AccountRepository, 'findOne'>,
    config: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>(JWT_ACCESS_TOKEN_SECRET_ENV),
    });
  }

  async validate(payload: PayloadToken) {
    if (typeof payload?.id !== 'string' || !payload.id) return null;

    const account = await this.accounts.findOne({
      where: { id: payload.id },
      select: {
        id: true,
        username: true,
        status: true,
        mustChangePassword: true,
        role: { name: true },
      },
      relations: { role: true },
    });
    if (!account || account.status !== AccountStatus.ACTIVE) return null;

    const user = {
      id: account.id,
      username: account.username,
      role: account.role?.name ?? null,
      mustChangePassword: account.mustChangePassword,
    };
    this.authContextProvider.setAuthContext({ user });
    return user;
  }
}
