import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { env } from 'process';
import { PayloadToken } from '../common/model/token.model';

@Injectable()
export class TokenAuthProvider extends JwtService {
  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {
    super();
  }

  generateAccessToken(payload: PayloadToken): string {
    return this.jwtService.sign(payload, {
      expiresIn: Number(env.JWT_ACCESS_TOKEN_EXPIRE_IN_SECONDS),
      secret: env.JWT_ACCESS_TOKEN_SECRET,
    });
  }

  generateRefreshToken(payload: PayloadToken): string {
    return this.jwtService.sign(payload, {
      expiresIn: Number(env.JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS),
      secret: env.JWT_REFRESH_TOKEN_SECRET,
    });
  }

  verifyAccessToken(token: string): PayloadToken {
    return this.jwtService.verify(token, {
      secret: env.JWT_ACCESS_TOKEN_SECRET,
    }) as PayloadToken;
  }

  verifyRefreshToken(token: string): PayloadToken {
    return this.jwtService.verify(token, {
      secret: env.JWT_REFRESH_TOKEN_SECRET,
    }) as PayloadToken;
  }
}
