import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { AutomaticJobService } from '../application/automatic-job-service';
import { AutomaticJobResponse } from './settings.response';

@ApiTags('Cài đặt')
@Controller('settings')
export class SettingsController {
  constructor(private readonly jobs: AutomaticJobService) {}

  @ApiConfigApp({
    summary: 'List automatic jobs with their schedules and last runs',
    dataType: [AutomaticJobResponse],
    roles: [Role.ADMIN],
  })
  @Get('jobs')
  async listJobs(): Promise<ResponseAPI<AutomaticJobResponse[]>> {
    return { message: ResponseMessage.GET, data: await this.jobs.list() };
  }
}
