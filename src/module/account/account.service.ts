import { Injectable } from '@nestjs/common';
import {
  GetAccountByIdResponseData,
  GetAllAccountsResponseData,
} from './payload/account.response';
import { AccountRepository } from '../../repository/auth.repository';
import { PageSizeQuery } from '../../common/model/query.model';
import { AppError, ErrorData } from '../../common/model/response-api.model';
import { ErrorResponseData } from '../../common/constant/response.constant';
import { UpdateAccountStatusDto } from './payload/account.request';

@Injectable()
export class AccountService {
  constructor(private readonly accountRepository: AccountRepository) {}
  async getAllAccounts(
    pageSizeQuery: PageSizeQuery,
  ): Promise<GetAllAccountsResponseData> {
    const { page, pageSize } = pageSizeQuery;

    const [accountEntityList, totalCount] =
      await this.accountRepository.findAndCount({
        skip: (page - 1) * pageSize,
        take: pageSize,
        relations: {
          roles: true,
          profile: true,
        },
      });
    return {
      totalPages: Math.ceil(totalCount / pageSize),
      accountList:
        GetAllAccountsResponseData.fromAccountEntityList(accountEntityList),
    };
  }

  async getAccountById(accountId: string): Promise<GetAccountByIdResponseData> {
    const accountEntity = await this.accountRepository.findOne({
      where: { id: accountId },
      relations: {
        roles: true,
        profile: true,
      },
    });

    if (!accountEntity) {
      throw new AppError(ErrorResponseData.USER_NOT_FOUND);
    }

    return await GetAccountByIdResponseData.fromAccountEntity(accountEntity);
  }

  async updateAccountStatus(
    accountId: string,
    body: UpdateAccountStatusDto,
  ): Promise<void> {
    const result = await this.accountRepository.update(
      { id: accountId },
      { status: body.status },
    );

    if (result.affected === 0) {
      throw new AppError(ErrorResponseData.USER_NOT_FOUND);
    }
  }
}
