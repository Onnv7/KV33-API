import type { Tokens } from '../application/auth-port';
import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { env } from 'process';
import { PayloadToken, RefreshPayload } from '../domain/token-payload';

@Injectable()
export class TokenAuthProvider implements Tokens {
  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {}

  generateAccessToken(payload: PayloadToken): string {
    return this.jwtService.sign(payload, {
      expiresIn: Number(env.JWT_ACCESS_TOKEN_EXPIRE_IN_SECONDS),
      secret: env.JWT_ACCESS_TOKEN_SECRET,
    });
  }

  generateRefreshToken(
    payload: PayloadToken,
    rememberSeconds: number | null,
  ): string {
    return this.jwtService.sign(
      { ...payload, remember: rememberSeconds !== null },
      {
        expiresIn:
          rememberSeconds ?? Number(env.JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS),
        secret: env.JWT_REFRESH_TOKEN_SECRET,
      },
    );
  }

  verifyRefreshToken(token: string): RefreshPayload {
    return this.jwtService.verify<RefreshPayload>(token, {
      secret: env.JWT_REFRESH_TOKEN_SECRET,
    });
  }
}
