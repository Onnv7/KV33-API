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
  UseInterceptors,
} from '@nestjs/common';
import { AppController } from '../../app.controller';
import {
  CreateFacilityListRequest,
  CreateFacilityRequest,
  DeleteFacilityListDto,
  UpdateFacilityDto,
} from './payload/facility.request';
import { FacilityService } from './facility.service';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import { AllowAllRoles } from '../../common/decorator/allow-all-roles.decorator';
import {
  SwaggerConstant,
  SwaggerResponse,
} from '../../common/constant/swagger.constant';
import { ApiConsumes, ApiParam, ApiTags } from '@nestjs/swagger';
import { ResponseAPI } from '../../common/model/response-api.model';
import {
  GetFacilityListResponse,
  GetFacilityStatisticsResponse,
  GetMyFacilityStatisticsResponse,
} from './payload/facility.response';
import { ResponseMessage } from '../../common/constant/response.constant';
import {
  CreateFacilityResponse,
  GetFacilityResponse,
  UpdateFacilityResponse,
} from './payload/facility.response';
import { ApiQueryURL } from '../../common/decorator/query-swagger.decorator';
import {
  BatchIdQuery,
  FacilityFilterQuery,
  KeyQuery,
  PageSizeQuery,
} from '../../common/model/query.model';
import { FileInterceptor } from '@nestjs/platform-express/multer/interceptors/file.interceptor';
import type { Multer } from 'multer';

@ApiTags('FACILITY')
@Controller('facility')
export class FacilityController extends AppController {
  constructor(private readonly facilityService: FacilityService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.CREATE_FACILITY,
    allowedAllRoles: true,
  })
  @Post()
  async createFacility(
    @Body() body: CreateFacilityRequest,
  ): Promise<ResponseAPI<CreateFacilityResponse>> {
    return {
      message: ResponseMessage.CREATE,
      data: await this.facilityService.createFacility(body),
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.CREATE_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @Post('list')
  async createFacilityList(
    @Body() body: CreateFacilityListRequest,
  ): Promise<ResponseAPI<void>> {
    const data = await this.facilityService.createFacilityList(body);
    return {
      message: ResponseMessage.CREATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.GET_FACILITY_BY_ID,
    allowedAllRoles: true,
  })
  @ApiParam(SwaggerConstant.FACILITY_ID)
  @ApiQueryURL([SwaggerConstant.BATCH_ID])
  @Get(':facilityId')
  async getFacilityById(
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: string,
  ): Promise<ResponseAPI<GetFacilityResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.facilityService.getFacilityById(facilityId, batchId),
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.UPDATE_FACILITY,
    allowedAllRoles: true,
  })
  @ApiQueryURL([SwaggerConstant.BATCH_ID])
  @ApiParam(SwaggerConstant.FACILITY_ID)
  @Put(':facilityId')
  async updateFacility(
    @Param('facilityId') facilityId: string,
    @Query() batchIdQuery: BatchIdQuery,
    @Body() updateFacilityDto: UpdateFacilityDto,
  ): Promise<ResponseAPI<UpdateFacilityResponse>> {
    await this.facilityService.updateFacility(
      facilityId,
      batchIdQuery,
      updateFacilityDto,
    );
    return {
      message: ResponseMessage.UPDATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.GET_ALL_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @ApiQueryURL([
    ...SwaggerConstant.PAGING,
    SwaggerConstant.BATCH_ID,
    SwaggerConstant.FACILITY_STATUS_FACILITY_FILTER,
    SwaggerConstant.OWNER_TYPE_FACILITY_FILTER,
    SwaggerConstant.FIRE_SAFETY_APPROVAL_STATUS_FACILITY_FILTER,
    SwaggerConstant.SUBJECT_TO_INSURANCE_FACILITY_FILTER,
    SwaggerConstant.FACILITY_CLASSIFICATION_FILTER_FACILITY_FILTER,
    SwaggerConstant.FACILITY_INDUSTRY_FILTER_FACILITY_FILTER,
  ])
  @Get('')
  async getAllFacilityList(
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() batchIdQuery: BatchIdQuery,
    @Query() keyQuery: KeyQuery,
    @Query() facilityFilterQuery: FacilityFilterQuery,
  ) {
    const data = await this.facilityService.getAllFacilityList(
      pageSizeQuery,
      batchIdQuery,
      keyQuery,
      facilityFilterQuery,
    );
    return {
      message: ResponseMessage.GET,
      data: data,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.GET_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @ApiQueryURL([
    ...SwaggerConstant.PAGING,
    SwaggerConstant.BATCH_ID,
    SwaggerConstant.ACCOUNT_ID,
    SwaggerConstant.KEY,
    SwaggerConstant.FACILITY_STATUS_FACILITY_FILTER,
    SwaggerConstant.OWNER_TYPE_FACILITY_FILTER,
    SwaggerConstant.FIRE_SAFETY_APPROVAL_STATUS_FACILITY_FILTER,
    SwaggerConstant.SUBJECT_TO_INSURANCE_FACILITY_FILTER,
    SwaggerConstant.FACILITY_CLASSIFICATION_FILTER_FACILITY_FILTER,
    SwaggerConstant.FACILITY_INDUSTRY_FILTER_FACILITY_FILTER,
  ])
  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @Get('/account/:accountId')
  async getFacilityList(
    @Param('accountId') accountId: string,
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() batchIdQuery: BatchIdQuery,
    @Query() keyQuery: KeyQuery,
    @Query() facilityFilterQuery: FacilityFilterQuery,
  ): Promise<ResponseAPI<GetFacilityListResponse>> {
    const data = await this.facilityService.getFacilityList(
      accountId,
      pageSizeQuery,
      batchIdQuery,
      keyQuery,
      facilityFilterQuery,
    );
    return {
      message: ResponseMessage.GET,
      data: data,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.CREATE_FACILITY_LIST_EXCEL,
    allowedAllRoles: true,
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

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.DELETE_FACILITY,
    allowedAllRoles: true,
  })
  @Delete(':facilityId')
  async deleteFacility(
    @Param('facilityId') facilityId: string,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.deleteFacility(facilityId);
    return {
      message: ResponseMessage.DELETE,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.IMPORT_FACILITY_FROM_PREVIOUS_BATCH,
    allowedAllRoles: true,
  })
  @Post('/import-from-previous-batch')
  async importFacilityFromPreviousBatch(): Promise<ResponseAPI<void>> {
    await this.facilityService.importFacilityFromPreviousBatch();
    return {
      message: ResponseMessage.CREATE,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.DELETE_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @Delete('/delete-facility-list')
  async deleteFacilityList(
    @Body() body: DeleteFacilityListDto,
  ): Promise<ResponseAPI<void>> {
    await this.facilityService.deleteFacilityList(body);
    return {
      message: ResponseMessage.DELETE,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.GET_FACILITY_STATISTICS,
    allowedAllRoles: true,
  })
  @Get('statistics/batch/:batchId')
  async getFacilityStatistics(
    @Param('batchId') batchId: string,
  ): Promise<ResponseAPI<GetFacilityStatisticsResponse>> {
    const data = await this.facilityService.getFacilityStatistics(batchId);
    return {
      message: ResponseMessage.GET,
      data: data,
    };
  }

  @ApiConfigApp({
    ...SwaggerResponse.FACILITY.GET_MY_FACILITY_STATISTICS,
    allowedAllRoles: true,
  })
  @Get('statistics/account/:accountId/batch/:batchId')
  async getMyFacilityStatistics(
    @Param('batchId') batchId: string,
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetMyFacilityStatisticsResponse>> {
    const data = await this.facilityService.getFacilityStatistics(
      batchId,
      accountId,
    );
    return {
      message: ResponseMessage.GET,
      data: data,
    };
  }
}
