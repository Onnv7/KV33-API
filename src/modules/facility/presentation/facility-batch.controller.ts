import {
  GetFacilityStatisticsResponse,
  GetMyFacilityStatisticsResponse,
} from './facility-statistics.response';

import { ApiOperation } from '@nestjs/swagger';
import { SwaggerSummary } from './facility.swagger';
import { Controller, Get, Param, Post, UseFilters } from '@nestjs/common';
import { AppController } from '../../../shared/http/app.controller';

import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';

import { ApiTags } from '@nestjs/swagger';
import { ResponseAPI } from '../../../shared/http/response.model';

import { ResponseMessage } from '../../../shared/http/constants/response.constant';

import { Role } from '../../../shared/domain/enums';
import { FacilityBatchService } from '../application/facility-batch-service';
import { FacilityExceptionFilter } from './facility-exception.filter';

@ApiTags('FACILITY')
@Controller('facility')
@UseFilters(FacilityExceptionFilter)
export class FacilityBatchController extends AppController {
  constructor(private readonly facilityBatchService: FacilityBatchService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.IMPORT_FACILITY_FROM_PREVIOUS_BATCH,
    roles: [Role.ADMIN],
  })
  @ApiOperation({
    operationId: 'FacilityController_importFacilityFromPreviousBatch',
  })
  @Post('/import-from-previous-batch')
  async importFacilityFromPreviousBatch(): Promise<ResponseAPI<void>> {
    await this.facilityBatchService.importFacilityFromPreviousBatch();
    return {
      message: ResponseMessage.CREATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.GET_FACILITY_STATISTICS,
    allowedAllRoles: true,
  })
  @ApiOperation({ operationId: 'FacilityController_getFacilityStatistics' })
  @Get('statistics/batch/:batchId')
  async getFacilityStatistics(
    @Param('batchId') batchId: string,
  ): Promise<ResponseAPI<GetFacilityStatisticsResponse>> {
    const data = await this.facilityBatchService.getFacilityStatistics(batchId);
    return {
      message: ResponseMessage.GET,
      data: data,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.GET_MY_FACILITY_STATISTICS,
    allowedAllRoles: true,
  })
  @ApiOperation({ operationId: 'FacilityController_getMyFacilityStatistics' })
  @Get('statistics/account/:accountId/batch/:batchId')
  async getMyFacilityStatistics(
    @Param('batchId') batchId: string,
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetMyFacilityStatisticsResponse>> {
    const data = await this.facilityBatchService.getFacilityStatistics(
      batchId,
      accountId,
    );
    return {
      message: ResponseMessage.GET,
      data: data,
    };
  }
}
