import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseFilters,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { AppController } from '../../../shared/http/app.controller';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { SwaggerConstant } from '../../../shared/http/constants/swagger.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { ResponseAPI } from '../../../shared/http/response.model';
import { AccountService } from '../application/account-service';
import {
  AccountExceptionFilter,
  AccountImportExceptionFilter,
} from './account.exception.filter';
import {
  AccountListQueryDto,
  ImportAccountRequestDto,
  UpdateAccountDto,
  UpdateAccountStatusDto,
} from './account.request';
import {
  GetAccountByIdResponseData,
  GetAllAccountsResponseData,
} from './account.response';
import { SwaggerSummary } from './account.swagger';

@ApiTags('ACCOUNT')
@UseFilters(AccountExceptionFilter, AccountImportExceptionFilter)
@Controller('account')
export class AccountController extends AppController {
  constructor(
    private readonly accountService: AccountService,
    private readonly authContext: AuthContextProvider,
  ) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.ACCOUNT.GET_ALL_ACCOUNTS,
    roles: [Role.ADMIN],
  })
  @Get()
  async getAllAccounts(
    @Query() query: AccountListQueryDto,
  ): Promise<ResponseAPI<GetAllAccountsResponseData>> {
    return {
      message: ResponseMessage.GET,
      data: await this.accountService.getAllAccounts(query),
    };
  }

  @ApiConfigApp({ summary: 'Preview account import', roles: [Role.ADMIN] })
  @Post('/import/check')
  async checkImport(@Body() body: ImportAccountRequestDto) {
    return {
      message: ResponseMessage.GET,
      data: await this.accountService.checkImport(body.rows),
    };
  }

  @ApiConfigApp({ summary: 'Import accounts', roles: [Role.ADMIN] })
  @Post('/import')
  async importAccounts(@Body() body: ImportAccountRequestDto) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.accountService.importAccounts(
        this.authContext.getAuthContext().user.id,
        body.rows,
      ),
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
    return {
      message: ResponseMessage.GET,
      data: await this.accountService.getAccountById(accountId),
    };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerSummary.ACCOUNT.UPDATE_ACCOUNT,
    roles: [Role.ADMIN],
  })
  @Patch('/:accountId')
  async updateAccount(
    @Param('accountId') accountId: string,
    @Body() body: UpdateAccountDto,
  ): Promise<ResponseAPI<void>> {
    await this.accountService.updateAccount(
      this.authContext.getAuthContext().user.id,
      accountId,
      body,
    );
    return { message: ResponseMessage.UPDATE };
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
    await this.accountService.updateAccountStatus(
      this.authContext.getAuthContext().user.id,
      accountId,
      body,
    );
    return { message: ResponseMessage.UPDATE };
  }
}
