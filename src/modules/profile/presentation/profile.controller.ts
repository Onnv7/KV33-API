import { Body, Controller, Get, Put, UseFilters } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppController } from '../../../shared/http/app.controller';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { ResponseAPI } from '../../../shared/http/response.model';
import { ProfileService } from '../application/profile-service';
import { ProfileExceptionFilter } from './profile.exception.filter';
import { UpdateProfileDto } from './profile.request';
import { GetProfileResponseData } from './profile.response';
import { SwaggerSummary } from './profile.swagger';

@ApiTags('PROFILE')
@UseFilters(ProfileExceptionFilter)
@Controller('profile')
export class ProfileController extends AppController {
  constructor(private readonly profileService: ProfileService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.PROFILE.GET_ME,
    allowedAllRoles: true,
  })
  @Get('me')
  async getProfile(): Promise<ResponseAPI<GetProfileResponseData>> {
    return {
      message: ResponseMessage.GET,
      data: await this.profileService.getProfile(),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.PROFILE.UPDATE_ME,
    allowedAllRoles: true,
  })
  @Put('me')
  async updateProfile(
    @Body() body: UpdateProfileDto,
  ): Promise<ResponseAPI<void>> {
    await this.profileService.updateProfile(body);
    return { message: ResponseMessage.UPDATE };
  }
}
