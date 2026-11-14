import { Controller, Get, Query, Param, Patch, Body } from '@nestjs/common';
import { AppController } from '../../app.controller';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import {
  GetAllAccountsResponseData,
  GetAccountByIdResponseData,
} from './payload/account.response';
import { ApiQueryURL } from '../../common/decorator/query-swagger.decorator';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { PageSizeIntPipe } from '../../common/pipe/page-size.pipe';
import { PageSizeQuery } from '../../common/model/query.model';
import { AccountService } from './account.service';
import { ResponseAPI } from '../../common/model/response-api.model';
import { ResponseMessage } from '../../common/constant/response.constant';
import { HasAuthorize } from '../../common/decorator/role.decorator';
import { Role } from '../../common/constant/enum.constant';
import { UpdateAccountStatusDto } from './payload/account.request';
import { AllowAllRoles } from '../../common/decorator/allow-all-roles.decorator';
import {
  SwaggerConstant,
  SwaggerResponse,
} from '../../common/constant/swagger.constant';

@ApiTags('ACCOUNT')
@Controller('account')
export class AccountController extends AppController {
  constructor(private readonly accountService: AccountService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerResponse.ACCOUNT.GET_ALL_ACCOUNTS,
    roles: [Role.ADMIN],
  })
  @ApiQueryURL(SwaggerConstant.PAGING)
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
    ...SwaggerResponse.ACCOUNT.GET_ACCOUNT_BY_ID,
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
    ...SwaggerResponse.ACCOUNT.UPDATE_ACCOUNT_STATUS,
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
