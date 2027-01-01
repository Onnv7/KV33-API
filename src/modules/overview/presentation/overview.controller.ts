import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { OverviewService } from '../application/overview-service';
import type { OverviewView } from '../domain/overview';
import type { OfficerStatsView } from '../domain/overview-officers';
import { OfficerStatsRequest } from './overview.request';
import { officerStatsSwagger, overviewSwagger } from './overview.swagger';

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

  @ApiConfigApp(officerStatsSwagger)
  @Get('officers')
  async officers(
    @Req() { user }: { user: UserContextType },
    @Query() { day, from, to }: OfficerStatsRequest,
  ): Promise<ResponseAPI<OfficerStatsView>> {
    const span = from && to ? { from, to } : undefined;
    if (span) {
      const days = (Date.parse(span.to) - Date.parse(span.from)) / 86_400_000;
      if (days < 0 || days > 366)
        throw new BadRequestException(
          'Khoảng ngày không hợp lệ (tối đa 367 ngày, từ ngày không sau đến ngày).',
        );
    }
    return {
      message: ResponseMessage.GET,
      data: await this.overview.officerStats(user, day, span),
    };
  }
}
