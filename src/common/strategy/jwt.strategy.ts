import { Inject, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { TokenAuthProvider } from '../../provider/token-auth.provider';
import { AuthContextProvider } from '../../provider/auth-context.provider';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly tokenAuthProvider: TokenAuthProvider,
    private readonly authContextProvider: AuthContextProvider,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_TOKEN_SECRET,
    });
  }

  async validate(payload: any) {
    const user = {
      id: payload.id,
      username: payload.username,
      roles: payload.roles,
    };
    this.authContextProvider.setAuthContext({ user });
    return user;
  }
}
