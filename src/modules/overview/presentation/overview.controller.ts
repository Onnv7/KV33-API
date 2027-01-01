import { Controller, Get, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { OverviewService } from '../application/overview-service';
import type { OverviewView } from '../domain/overview';
import { overviewSwagger } from './overview.swagger';

@ApiTags('Overview')
@Controller('overview')
export class OverviewController {
  constructor(private readonly overview: OverviewService) {}

  @ApiConfigApp(overviewSwagger)
  @Get()
  async view(
    @Req() { user }: { user: UserContextType },
  ): Promise<ResponseAPI<OverviewView>> {
    return {
      message: ResponseMessage.GET,
      data: await this.overview.view(user),
    };
  }
}
