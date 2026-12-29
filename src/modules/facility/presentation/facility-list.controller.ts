import { ApiOperation } from '@nestjs/swagger';

import { DeleteFacilityListDto } from './facility-update.request';
import {
  SwaggerSummary,
  SwaggerQuery as LocalSwaggerQuery,
} from './facility.swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  Req,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { AppController } from '../../../shared/http/app.controller';

import { FacilityService } from '../application/facility-service';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  SwaggerQuery,
  SwaggerConstant,
} from '../../../shared/http/constants/swagger.constant';
import { ApiConsumes, ApiParam, ApiTags } from '@nestjs/swagger';
import { ResponseAPI } from '../../../shared/http/response.model';
import {
  GetAllFacilityListResponse,
  GetFacilityListResponse,
} from './facility.response';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';

import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';
import {
  BatchIdQuery,
  FacilityFilterQuery,
  KeyQuery,
  PageSizeQuery,
} from '../../../shared/http/dto/query.dto';
import { FileInterceptor } from '@nestjs/platform-express/multer/interceptors/file.interceptor';
import { Role } from '../../../shared/domain/enums';

import { FacilityExceptionFilter } from './facility-exception.filter';
import { FacilitySortQuery } from './facility-sort.request';
import { TableColumnExceptionFilter } from '../../table-column/presentation/table-column-exception.filter';

@ApiTags('FACILITY')
@Controller('facility')
@UseFilters(FacilityExceptionFilter, TableColumnExceptionFilter)
export class FacilityListController extends AppController {
  constructor(private readonly facilityService: FacilityService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.GET_ALL_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @ApiOperation({ operationId: 'FacilityController_getAllFacilityList' })
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.BATCH_ID,
    LocalSwaggerQuery.FACILITY_STATUS_FACILITY_FILTER,
    LocalSwaggerQuery.FACILITY_COLUMNS_FILTER,
    LocalSwaggerQuery.FACILITY_INDUSTRY_FILTER,
    LocalSwaggerQuery.FACILITY_WARD_FILTER,
    LocalSwaggerQuery.FACILITY_OFFICER_FILTER,
  ])
  @Get('')
  async getAllFacilityList(
    @Req() request: { user: UserContextType },
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() batchIdQuery: BatchIdQuery,
    @Query() keyQuery: KeyQuery,
    @Query() facilityFilterQuery: FacilityFilterQuery,
    @Query() { sortBy, sortDir }: FacilitySortQuery,
  ): Promise<ResponseAPI<GetAllFacilityListResponse>> {
    const data = await this.facilityService.getAllFacilityList({
      page: pageSizeQuery.page,
      pageSize: pageSizeQuery.pageSize,
      batchId: batchIdQuery.batchId,
      key: keyQuery.key,
      filters: facilityFilterQuery,
      sortBy,
      sortDir,
    });
    return {
      message: ResponseMessage.GET,
      data: {
        ...data,
        facilityList: GetAllFacilityListResponse.fromFacilityList(
          data.facilityList,
          batchIdQuery.batchId,
          request.user.role,
        ),
      },
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.GET_FACILITY_LIST,
    allowedAllRoles: true,
  })
  @ApiOperation({ operationId: 'FacilityController_getFacilityList' })
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.BATCH_ID,
    SwaggerQuery.ACCOUNT_ID,
    SwaggerQuery.KEY,
    LocalSwaggerQuery.FACILITY_STATUS_FACILITY_FILTER,
    LocalSwaggerQuery.FACILITY_COLUMNS_FILTER,
    LocalSwaggerQuery.FACILITY_INDUSTRY_FILTER,
    LocalSwaggerQuery.FACILITY_WARD_FILTER,
    LocalSwaggerQuery.FACILITY_OFFICER_FILTER,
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
    @Query() { sortBy, sortDir }: FacilitySortQuery,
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
        sortBy,
        sortDir,
      },
    );
    return {
      message: ResponseMessage.GET,
      data: {
        ...data,
        facilityList: GetFacilityListResponse.fromFacilityList(
          data.facilityList,
          batchIdQuery.batchId,
          request.user.role,
        ),
      },
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.FACILITY.CREATE_FACILITY_LIST_EXCEL,
    roles: [Role.INSPECTION_OFFICER],
    file: true,
  })
  @ApiOperation({ operationId: 'FacilityController_createFacilityListExcel' })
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
  @ApiOperation({ operationId: 'FacilityController_deleteFacilityList' })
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
  @ApiOperation({ operationId: 'FacilityController_deleteFacility' })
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
}
