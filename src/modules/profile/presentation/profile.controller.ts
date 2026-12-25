import {
  SwaggerSummary,
  SwaggerConstant as LocalSwaggerConstant,
} from './profile.swagger';
import { UseFilters } from '@nestjs/common';
import { ProfileExceptionFilter } from './profile.exception.filter';
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ProfileService } from '../application/profile-service';
import { ResponseAPI } from '../../../shared/http/response.model';
import { GetProfileResponseData } from './profile.response';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { AppController } from '../../../shared/http/app.controller';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { UpdateProfileDto } from './profile.request';
import { SwaggerConstant } from '../../../shared/http/constants/swagger.constant';

@ApiTags('PROFILE')
@UseFilters(ProfileExceptionFilter)
@Controller('profile')
export class ProfileController extends AppController {
  constructor(private readonly profileService: ProfileService) {
    super();
  }

  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiConfigApp({
    ...SwaggerSummary.PROFILE.GET_PROFILE_BY_ACCOUNT_ID,
    allowedAllRoles: true,
  })
  @Get(':accountId')
  async getProfile(
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetProfileResponseData>> {
    const data = await this.profileService.getProfile(accountId);
    return { message: ResponseMessage.GET, data };
  }

  @ApiParam(LocalSwaggerConstant.PROFILE_ID)
  @ApiConfigApp({
    ...SwaggerSummary.PROFILE.UPDATE_PROFILE_BY_PROFILE_ID,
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
