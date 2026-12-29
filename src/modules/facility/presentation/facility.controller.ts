import { TableColumnExceptionFilter } from '../../table-column/presentation/table-column-exception.filter';
import {
  BatchUpdateFacilityResponse,
  CreateFacilityResponse,
} from './facility-write.response';

import {
  BatchUpdateFacilityDto,
  UpdateFacilityDto,
} from './facility-update.request';
import {
  facilityUpdateRoles,
  SwaggerSummary,
  SwaggerConstant as LocalSwaggerConstant,
} from './facility.swagger';
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { AppController } from '../../../shared/http/app.controller';
import {
  CreateFacilityListRequest,
  CreateFacilityRequest,
} from './facility.request';
import { FacilityService } from '../application/facility-service';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { SwaggerQuery } from '../../../shared/http/constants/swagger.constant';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ResponseAPI } from '../../../shared/http/response.model';

import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { GetFacilityResponse } from './facility.response';
import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';
import { BatchIdQuery } from '../../../shared/http/dto/query.dto';

import { Role } from '../../../shared/domain/enums';

import { FacilityExceptionFilter } from './facility-exception.filter';

@ApiTags('FACILITY')
@Controller('facility')
@UseFilters(FacilityExceptionFilter, TableColumnExceptionFilter)
export class FacilityController extends AppController {
  constructor(private readonly facilityService: FacilityService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.CREATE_FACILITY,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Post()
  async createFacility(
    @Req() request: { user: UserContextType },
    @Body() body: CreateFacilityRequest,
  ): Promise<ResponseAPI<CreateFacilityResponse>> {
    const data = await this.facilityService.createFacility(request.user, body);
    return {
      message: ResponseMessage.CREATE,
      data: CreateFacilityResponse.fromFacility(data),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.CREATE_FACILITY_LIST,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Post('list')
  async createFacilityList(
    @Req() request: { user: UserContextType },
    @Body() body: CreateFacilityListRequest,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.createFacilityList(request.user, body);
    return {
      message: ResponseMessage.CREATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.GET_FACILITY_BY_ID,
    allowedAllRoles: true,
  })
  @ApiParam(LocalSwaggerConstant.FACILITY_ID)
  @ApiQueryURL([SwaggerQuery.BATCH_ID])
  @Get(':facilityId')
  async getFacilityById(
    @Req() request: { user: UserContextType },
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: string,
  ): Promise<ResponseAPI<GetFacilityResponse>> {
    return {
      message: ResponseMessage.GET,
      data: GetFacilityResponse.fromFacility(
        await this.facilityService.getFacilityById(facilityId, batchId),
        batchId,
        request.user.role,
      ),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.UPDATE_FACILITY,
    roles: facilityUpdateRoles,
  })
  @ApiQueryURL([SwaggerQuery.BATCH_ID])
  @ApiParam(LocalSwaggerConstant.FACILITY_ID)
  @Put(':facilityId')
  async updateFacility(
    @Req() request: { user: UserContextType },
    @Param('facilityId') facilityId: string,
    @Query() batchIdQuery: BatchIdQuery,
    @Body() updateFacilityDto: UpdateFacilityDto,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.updateFacility(
      request.user,
      facilityId,
      batchIdQuery.batchId,
      updateFacilityDto,
    );
    return {
      message: ResponseMessage.UPDATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.BATCH_UPDATE_FACILITY,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @ApiQueryURL([SwaggerQuery.BATCH_ID])
  @Patch('batch-update')
  async batchUpdateFacilities(
    @Req() request: { user: UserContextType },
    @Query() batchIdQuery: BatchIdQuery,
    @Body() body: BatchUpdateFacilityDto,
  ): Promise<ResponseAPI<BatchUpdateFacilityResponse>> {
    const data = await this.facilityService.batchUpdateFacilities(
      request.user,
      batchIdQuery.batchId,
      body.items,
    );
    return { message: ResponseMessage.UPDATE, data };
  }
}
