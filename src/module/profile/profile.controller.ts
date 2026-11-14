import { All, Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiParam, ApiResponseProperty, ApiTags } from '@nestjs/swagger';
import { ProfileService } from './profile.service';
import { ResponseAPI } from '../../common/model/response-api.model';
import { GetProfileResponseData } from './payload/profile.response';
import { ResponseMessage } from '../../common/constant/response.constant';
import { AppController } from '../../app.controller';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import { UpdateProfileDto } from './payload/profile.request';
import { AllowAllRoles } from '../../common/decorator/allow-all-roles.decorator';
import {
  SwaggerResponse,
  SwaggerConstant,
} from '../../common/constant/swagger.constant';

@ApiTags('PROFILE')
@Controller('profile')
export class ProfileController extends AppController {
  constructor(private readonly profileService: ProfileService) {
    super();
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerResponse.PROFILE.GET_PROFILE_BY_ACCOUNT_ID,
    allowedAllRoles: true,
  })
  @Get(':accountId')
  async getProfile(
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetProfileResponseData>> {
    const data = await this.profileService.getProfile(accountId);
    return { message: ResponseMessage.GET, data };
  }

  @ApiParam(SwaggerConstant.PROFILE_ID)
  @ApiConfigApp({
    ...SwaggerResponse.PROFILE.UPDATE_PROFILE_BY_PROFILE_ID,
    allowedAllRoles: true,
  })
  @Put(':profileId')
  async updateProfile(
    @Param('profileId') profileId: string,
    @Body() body: UpdateProfileDto,
  ): Promise<ResponseAPI<void>> {
    await this.profileService.updateProfile(profileId, body);
    return { message: ResponseMessage.UPDATE };
  }
}
