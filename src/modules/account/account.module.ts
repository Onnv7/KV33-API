import { Module } from '@nestjs/common';
import { AccountController } from './presentation/account.controller';
import { AccountService } from './application/account-service';

@Module({
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
