import { SwaggerSummary } from './account.swagger';
import { UseFilters } from '@nestjs/common';
import { AccountExceptionFilter } from './account.exception.filter';
import { Controller, Get, Query, Param, Patch, Body } from '@nestjs/common';
import { AppController } from '../../../shared/http/app.controller';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  GetAllAccountsResponseData,
  GetAccountByIdResponseData,
} from './account.response';
import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { PageSizeQuery } from '../../../shared/http/dto/query.dto';
import { AccountService } from '../application/account-service';
import { ResponseAPI } from '../../../shared/http/response.model';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { Role } from '../../../shared/domain/enums';
import { UpdateAccountStatusDto } from './account.request';
import {
  SwaggerQuery,
  SwaggerConstant,
} from '../../../shared/http/constants/swagger.constant';

@ApiTags('ACCOUNT')
@UseFilters(AccountExceptionFilter)
@Controller('account')
export class AccountController extends AppController {
  constructor(private readonly accountService: AccountService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.ACCOUNT.GET_ALL_ACCOUNTS,
    roles: [Role.ADMIN],
  })
  @ApiQueryURL(SwaggerQuery.PAGING)
  @Get()
  async getAllAccounts(
    @Query() pageSizeQuery: PageSizeQuery,
  ): Promise<ResponseAPI<GetAllAccountsResponseData>> {
    return {
      message: ResponseMessage.GET,
      data: await this.accountService.getAllAccounts(pageSizeQuery),
    };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerSummary.ACCOUNT.GET_ACCOUNT_BY_ID,
    roles: [Role.ADMIN],
  })
  @Get('/:accountId')
  async getAccountById(
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetAccountByIdResponseData>> {
    const responseData = await this.accountService.getAccountById(accountId);
    return {
      message: ResponseMessage.GET,
      data: responseData,
    };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerSummary.ACCOUNT.UPDATE_ACCOUNT_STATUS,
    roles: [Role.ADMIN],
  })
  @Patch('/:accountId/status')
  async updateAccountStatus(
    @Param('accountId') accountId: string,
    @Body() body: UpdateAccountStatusDto,
  ): Promise<ResponseAPI<void>> {
    await this.accountService.updateAccountStatus(accountId, body);
    return {
      message: ResponseMessage.UPDATE,
    };
  }
}
