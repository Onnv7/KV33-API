import { DataSource, Repository } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { AccountEntity } from '../../../database/entities/account.entity';
import { InjectDataSource } from '@nestjs/typeorm';
import { AccountStatus } from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppError } from '../../../shared/http/response.model';

@Injectable()
export class AccountRepository extends Repository<AccountEntity> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super(AccountEntity, dataSource.createEntityManager());
  }
  async findActiveAccountOrFail(accountId: string): Promise<AccountEntity> {
    const account = await this.findOne({
      where: {
        id: accountId,
      },
    });

    if (!account) {
      throw new AppError(ErrorResponseData.USER_NOT_FOUND);
    }

    if (account.status !== AccountStatus.ACTIVE) {
      throw new AppError(ErrorResponseData.ACCOUNT_INACTIVE);
    }

    return account;
  }
}
