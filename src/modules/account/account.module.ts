import { TypeOrmAccountStore } from './infrastructure/typeorm-account-store';
import { Module } from '@nestjs/common';
import { AccountController } from './presentation/account.controller';
import { AccountService } from './application/account-service';

@Module({
  controllers: [AccountController],
  providers: [
    TypeOrmAccountStore,
    {
      provide: AccountService,
      inject: [TypeOrmAccountStore],
      useFactory: (store: TypeOrmAccountStore) => new AccountService(store),
    },
  ],
})
export class AccountModule {}
