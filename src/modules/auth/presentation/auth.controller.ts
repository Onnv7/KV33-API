import { SwaggerSummary } from './auth.swagger';
import { UseFilters } from '@nestjs/common';
import { AuthExceptionFilter } from './auth.exception.filter';
import { Body, Controller, Get, Param, Patch, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../application/auth-service';
import {
  ChangePasswordDto,
  CreateAccountDto,
  LoginAccountDto,
} from './auth.request';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { AppController } from '../../../shared/http/app.controller';
import { ResponseAPI } from '../../../shared/http/response.model';
import {
  LoginAccountResponseData,
  RefreshTokenResponseData,
} from './auth.response';
import { Role } from '../../../shared/domain/enums';
import { SwaggerConstant } from '../../../shared/http/constants/swagger.constant';
import type { Response } from 'express';
import { JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS_ENV } from '../../../config/env.constant';
import { Cookie } from '../../../shared/http/decorators/cookie.decorator';

@ApiTags('AUTH')
@UseFilters(AuthExceptionFilter)
@Controller('auth')
export class AuthController extends AppController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.AUTH.REGISTER,
    roles: [Role.ADMIN],
  })
  @Post('create-account')
  async createAccount(
    @Body() body: CreateAccountDto,
  ): Promise<{ message: string }> {
    await this.authService.createAccount(body);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp(SwaggerSummary.AUTH.LOGIN)
  @Post('login')
  async login(
    @Body() body: LoginAccountDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ResponseAPI<LoginAccountResponseData>> {
    const { refreshToken: refreshTokenData, ...data } =
      await this.authService.loginAccount(body);
    res.cookie('refreshToken', refreshTokenData, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge:
        Number(
          this.configService.get(JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS_ENV),
        ) * 1000,
    });
    return { message: ResponseMessage.GET, data };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerSummary.AUTH.CHANGE_PASSWORD,
    allowedAllRoles: true,
  })
  @Patch('change-password/:accountId')
  async changePassword(
    @Body() body: ChangePasswordDto,
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<void>> {
    await this.authService.changePassword(body, accountId);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerSummary.AUTH.RESET_PASSWORD,
    roles: [Role.ADMIN],
  })
  @Patch('/:accountId/reset-password')
  async resetPassword(
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<void>> {
    await this.authService.resetPassword(accountId);
    return {
      message: ResponseMessage.UPDATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.AUTH.REFRESH_TOKEN,
  })
  @ApiCookieAuth('refreshToken')
  @Get('refresh-token')
  async refreshToken(
    @Cookie('refreshToken') refreshToken: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ResponseAPI<RefreshTokenResponseData>> {
    const { refreshToken: refreshTokenData, ...data } =
      await this.authService.refreshToken(refreshToken);
    res.cookie('refreshToken', refreshTokenData, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge:
        Number(
          this.configService.get(JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS_ENV),
        ) * 1000,
    });
    return { message: ResponseMessage.GET, data };
  }
}
