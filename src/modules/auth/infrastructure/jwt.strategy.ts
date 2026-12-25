import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import type { PayloadToken } from '../domain/token-payload';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly authContextProvider: AuthContextProvider) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_TOKEN_SECRET,
    });
  }

  validate(payload: PayloadToken) {
    if (payload.role === undefined) return null;
    const user = {
      id: payload.id,
      username: payload.username,
      role: payload.role,
    };
    this.authContextProvider.setAuthContext({ user });
    return user;
  }
}
