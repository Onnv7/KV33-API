import { BcryptPasswords } from '../auth/infrastructure/bcrypt-passwords';
import { TypeOrmAccountStore } from './infrastructure/typeorm-account-store';
import { Module } from '@nestjs/common';
import { AccountController } from './presentation/account.controller';
import { AccountService } from './application/account-service';

@Module({
  controllers: [AccountController],
  providers: [
    TypeOrmAccountStore,
    BcryptPasswords,
    {
      provide: AccountService,
      inject: [TypeOrmAccountStore, BcryptPasswords],
      useFactory: (store: TypeOrmAccountStore, passwords: BcryptPasswords) =>
        new AccountService(store, passwords),
    },
  ],
})
export class AccountModule {}
