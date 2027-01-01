import { SwaggerSummary } from './auth.swagger';
import { UseFilters } from '@nestjs/common';
import { AuthExceptionFilter } from './auth.exception.filter';
import { Body, Controller, Get, Param, Patch, Post, Res } from '@nestjs/common';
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
import { Cookie } from '../../../shared/http/decorators/cookie.decorator';

@ApiTags('AUTH')
@UseFilters(AuthExceptionFilter)
@Controller('auth')
export class AuthController extends AppController {
  constructor(private readonly authService: AuthService) {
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
    const {
      refreshToken: refreshTokenData,
      refreshMaxAgeSeconds,
      ...data
    } = await this.authService.loginAccount(body);
    setRefreshCookie(res, refreshTokenData, refreshMaxAgeSeconds);
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.AUTH.CHANGE_PASSWORD,
    allowedAllRoles: true,
  })
  @Patch('change-password')
  async changePassword(
    @Body() body: ChangePasswordDto,
  ): Promise<ResponseAPI<void>> {
    await this.authService.changePassword(body);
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
    const {
      refreshToken: refreshTokenData,
      refreshMaxAgeSeconds,
      ...data
    } = await this.authService.refreshToken(refreshToken);
    setRefreshCookie(res, refreshTokenData, refreshMaxAgeSeconds);
    return { message: ResponseMessage.GET, data };
  }
}

function setRefreshCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number | null,
) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    ...(maxAgeSeconds === null ? {} : { maxAge: maxAgeSeconds * 1000 }),
  });
}
