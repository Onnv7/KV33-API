import { BcryptPasswords } from './infrastructure/bcrypt-passwords';
import { TokenAuthProvider } from './infrastructure/jwt-token.provider';
import { AuthContextProvider } from '../../shared/auth-context/auth-context.provider';
import { TypeOrmAuthStore } from './infrastructure/typeorm-auth-store';
import { Module } from '@nestjs/common';
import { AuthController } from './presentation/auth.controller';
import { AuthService } from './application/auth-service';

@Module({
  controllers: [AuthController],
  providers: [
    TypeOrmAuthStore,
    BcryptPasswords,
    {
      provide: AuthService,
      inject: [
        TypeOrmAuthStore,
        BcryptPasswords,
        TokenAuthProvider,
        AuthContextProvider,
      ],
      useFactory: (
        store: TypeOrmAuthStore,
        passwords: BcryptPasswords,
        tokens: TokenAuthProvider,
        context: AuthContextProvider,
      ) =>
        new AuthService(
          store,
          passwords,
          tokens,
          () => context.getAuthContext()?.user?.id,
        ),
    },
  ],
})
export class AuthModule {}
