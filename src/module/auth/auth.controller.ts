import { Body, Controller, Get, Param, Patch, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  CreateAccountDto,
  LoginAccountDto,
} from './payload/auth.request';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import { ResponseMessage } from '../../common/constant/response.constant';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AppController } from '../../app.controller';
import { ResponseAPI } from '../../common/model/response-api.model';
import {
  LoginAccountResponseData,
  RefreshTokenResponseData,
} from './payload/auth.response';
import { HasAuthorize } from '../../common/decorator/role.decorator';
import { Role } from '../../common/constant/enum.constant';
import {
  SwaggerResponse,
  SwaggerConstant,
} from '../../common/constant/swagger.constant';
import type { Response } from 'express';
import { JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS_ENV } from '../../common/constant/config.constant';
import { Cookie } from '../../common/decorator/cookie.decorator';

@ApiTags('AUTH')
@Controller('auth')
export class AuthController extends AppController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerResponse.AUTH.REGISTER,
    roles: [Role.ADMIN],
  })
  @Post('create-account')
  async createAccount(
    @Body() body: CreateAccountDto,
  ): Promise<{ message: string }> {
    await this.authService.createAccount(body);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp(SwaggerResponse.AUTH.LOGIN)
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
      maxAge: this.configService.get<number>(
        JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS_ENV,
      ),
    });
    return { message: ResponseMessage.GET, data };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerResponse.AUTH.CHANGE_PASSWORD,
    allowedAllRoles: true,
  })
  @Patch('change-password/:accountId')
  async changePassword(
    @Body() body: ChangePasswordDto,
    @Param('accountId') accountId: string,
  ): Promise<{ message: string }> {
    await this.authService.changePassword(body, accountId);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerResponse.AUTH.RESET_PASSWORD,
    roles: [Role.ADMIN],
  })
  @Patch('/:accountId/reset-password')
  async resetPassword(
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<void>> {
    const data = await this.authService.resetPassword(accountId);
    return {
      message: ResponseMessage.UPDATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.AUTH.REFRESH_TOKEN,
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
      maxAge: this.configService.get<number>(
        JWT_REFRESH_TOKEN_EXPIRE_IN_SECONDS_ENV,
      ),
    });
    return { message: ResponseMessage.GET, data };
  }
}
