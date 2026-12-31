import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { LocationService } from '../location.service';

@ApiTags('Location')
@Controller('location')
export class LocationController {
  constructor(private readonly location: LocationService) {}

  @Post('resolve')
  @ApiConfigApp({
    summary: 'Resolve Google Maps short link',
    roles: Object.values(Role),
  })
  async resolve(@Body() body: { url?: unknown }) {
    return {
      message: 'Đã đọc link bản đồ.',
      data: await this.location.resolve(body?.url),
    };
  }
}
