import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  Req,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { AppController } from '../../../shared/http/app.controller';
import {
  CreateFacilityListRequest,
  CreateFacilityRequest,
  DeleteFacilityListDto,
  UpdateFacilityDto,
} from './facility.request';
import { FacilityService } from '../application/facility-service';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  SwaggerConstant,
  SwaggerQuery,
  SwaggerSummary,
} from '../../../shared/http/constants/swagger.constant';
import { ApiConsumes, ApiParam, ApiTags } from '@nestjs/swagger';
import { ResponseAPI } from '../../../shared/http/response.model';
import {
  GetAllFacilityListResponse,
  GetFacilityListResponse,
  GetFacilityStatisticsResponse,
  GetMyFacilityStatisticsResponse,
} from './facility.response';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import {
  CreateFacilityResponse,
  GetFacilityResponse,
  UpdateFacilityResponse,
} from './facility.response';
import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';
import {
  BatchIdQuery,
  FacilityFilterQuery,
  KeyQuery,
  PageSizeQuery,
} from '../../../shared/http/dto/query.dto';
import { FileInterceptor } from '@nestjs/platform-express/multer/interceptors/file.interceptor';
import { Role } from '../../../shared/domain/enums';
import { FacilityBatchService } from '../application/facility-batch-service';
import { FacilityExceptionFilter } from './facility-exception.filter';

@ApiTags('FACILITY')
@Controller('facility')
@UseFilters(FacilityExceptionFilter)
export class FacilityController extends AppController {
  constructor(
    private readonly facilityService: FacilityService,
    private readonly facilityBatchService: FacilityBatchService,
  ) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.CREATE_FACILITY,
    roles: [Role.INSPECTION_OFFICER],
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
    roles: [Role.INSPECTION_OFFICER],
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
  @ApiParam(SwaggerConstant.FACILITY_ID)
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
        request.user.roles,
      ),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.UPDATE_FACILITY,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @ApiQueryURL([SwaggerQuery.BATCH_ID])
  @ApiParam(SwaggerConstant.FACILITY_ID)
  @Put(':facilityId')
  async updateFacility(
    @Req() request: { user: UserContextType },
    @Param('facilityId') facilityId: string,
    @Query() batchIdQuery: BatchIdQuery,
    @Body() updateFacilityDto: UpdateFacilityDto,
  ): Promise<ResponseAPI<UpdateFacilityResponse>> {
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
    ...SwaggerSummary.FACILITY.GET_ALL_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.BATCH_ID,
    SwaggerQuery.FACILITY_STATUS_FACILITY_FILTER,
    SwaggerQuery.OWNER_TYPE_FACILITY_FILTER,
    SwaggerQuery.FIRE_SAFETY_APPROVAL_STATUS_FACILITY_FILTER,
    SwaggerQuery.APPENDIX_FACILITY_FILTER,
    SwaggerQuery.FACILITY_INDUSTRY_FILTER,
  ])
  @Get('')
  async getAllFacilityList(
    @Req() request: { user: UserContextType },
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() batchIdQuery: BatchIdQuery,
    @Query() keyQuery: KeyQuery,
    @Query() facilityFilterQuery: FacilityFilterQuery,
  ): Promise<ResponseAPI<GetAllFacilityListResponse>> {
    const data = await this.facilityService.getAllFacilityList({
      page: pageSizeQuery.page,
      pageSize: pageSizeQuery.pageSize,
      batchId: batchIdQuery.batchId,
      key: keyQuery.key,
      filters: facilityFilterQuery,
    });
    return {
      message: ResponseMessage.GET,
      data: {
        ...data,
        facilityList: GetAllFacilityListResponse.fromFacilityList(
          data.facilityList,
          batchIdQuery.batchId,
          request.user.roles,
        ),
      },
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.GET_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.BATCH_ID,
    SwaggerQuery.ACCOUNT_ID,
    SwaggerQuery.KEY,
    SwaggerQuery.FACILITY_STATUS_FACILITY_FILTER,
    SwaggerQuery.OWNER_TYPE_FACILITY_FILTER,
    SwaggerQuery.FIRE_SAFETY_APPROVAL_STATUS_FACILITY_FILTER,
    SwaggerQuery.APPENDIX_FACILITY_FILTER,
    SwaggerQuery.FACILITY_INDUSTRY_FILTER,
  ])
  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @Get('/account/:accountId')
  async getFacilityList(
    @Req() request: { user: UserContextType },
    @Param('accountId') accountId: string,
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() batchIdQuery: BatchIdQuery,
    @Query() keyQuery: KeyQuery,
    @Query() facilityFilterQuery: FacilityFilterQuery,
  ): Promise<ResponseAPI<GetFacilityListResponse>> {
    const data = await this.facilityService.getFacilityList(
      request.user,
      accountId,
      {
        page: pageSizeQuery.page,
        pageSize: pageSizeQuery.pageSize,
        batchId: batchIdQuery.batchId,
        key: keyQuery.key,
        filters: facilityFilterQuery,
      },
    );
    return {
      message: ResponseMessage.GET,
      data: {
        ...data,
        facilityList: GetFacilityListResponse.fromFacilityList(
          data.facilityList,
          batchIdQuery.batchId,
          request.user.roles,
        ),
      },
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.CREATE_FACILITY_LIST_EXCEL,
    roles: [Role.INSPECTION_OFFICER],
    file: true,
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('/excel')
  async createFacilityListExcel(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.createFacilityListExcel(file.buffer);
    return {
      message: ResponseMessage.CREATE,
    };
  }

  // Must stay above ':facilityId', which would otherwise match this path.
  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.DELETE_FACILITY_LIST,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Delete('/delete-facility-list')
  async deleteFacilityList(
    @Req() request: { user: UserContextType },
    @Body() body: DeleteFacilityListDto,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.deleteFacilityList(
      request.user,
      body.facilityIdList,
    );
    return {
      message: ResponseMessage.DELETE,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.DELETE_FACILITY,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Delete(':facilityId')
  async deleteFacility(
    @Req() request: { user: UserContextType },
    @Param('facilityId') facilityId: string,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.deleteFacility(request.user, facilityId);
    return {
      message: ResponseMessage.DELETE,
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.IMPORT_FACILITY_FROM_PREVIOUS_BATCH,
    roles: [Role.ADMIN],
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
