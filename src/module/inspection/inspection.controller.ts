import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  SwaggerConstant,
  SwaggerQuery,
  SwaggerSummary,
} from '../../common/constant/swagger.constant';
import { ApiConfigApp } from '../../common/decorator/response-swagger.decorator';
import {
  CreateInspectionReportRequest,
  CreateInspectionScheduleRequest,
  CancelInspectionRequest,
} from './payload/request.payload';
import { InspectionService } from './inspection.service';
import { AppController } from '../../app.controller';
import { ResponseMessage } from '../../common/constant/response.constant';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import {
  AccountIdQuery,
  DateRangeQuery,
  InspectionStatusQuery,
  KeyQuery,
  PageSizeQuery,
} from '../../common/model/query.model';
import { ApiQueryURL } from '../../common/decorator/query-swagger.decorator';
import { Role } from '../../common/constant/enum.constant';
import { ResponseAPI } from '../../common/model/response-api.model';
import { GetInspectionScheduleList } from './payload/response.payload';

@ApiTags('INSPECTION')
@Controller('inspection')
export class InspectionController extends AppController {
  constructor(private readonly inspectionService: InspectionService) {
    super();
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.CREATE_INSPECTION_REPORT,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Patch('/create-report')
  async createInspectionReport(
    @Body() body: CreateInspectionReportRequest,
  ): Promise<ResponseAPI<void>> {
    await this.inspectionService.createInspectionReport(body);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.GET_INSPECTION_SCHEDULE_LIST,
    roles: [Role.ADMIN, Role.LEADER, Role.DEPUTY],
  })
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.KEY,
    SwaggerQuery.FROM_DATE,
    SwaggerQuery.TO_DATE,
    SwaggerQuery.INSPECTION_STATUS_LIST,
    SwaggerQuery.ACCOUNT_ID_OPTIONAL,
  ])
  @Get()
  async getInspectionScheduleList(
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() keyQuery: KeyQuery,
    @Query() dateRangeQuery: DateRangeQuery,
    @Query() inspectionStatusQuery: InspectionStatusQuery,
    @Query() accountQuery: AccountIdQuery,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.getInspectionScheduleList(
      pageSizeQuery,
      keyQuery,
      dateRangeQuery,
      inspectionStatusQuery,
      accountQuery,
    );
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.GET_INSPECTION_SCHEDULE_LIST,
    allowedAllRoles: true,
  })
  @ApiParam(SwaggerConstant.ACCOUNT_ID)
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.KEY,
    SwaggerQuery.FROM_DATE,
    SwaggerQuery.TO_DATE,
    SwaggerQuery.INSPECTION_STATUS_LIST,
  ])
  @Get('/account/:accountId')
  async getInspectionScheduleListByAccount(
    @Query() pageSizeQuery: PageSizeQuery,
    @Query() keyQuery: KeyQuery,
    @Query() dateRangeQuery: DateRangeQuery,
    @Query() inspectionStatusQuery: InspectionStatusQuery,
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data =
      await this.inspectionService.getInspectionScheduleListByAccount(
        pageSizeQuery,
        keyQuery,
        dateRangeQuery,
        inspectionStatusQuery,
        accountId,
      );
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.CREATE_INSPECTION_SCHEDULE,
    allowedAllRoles: true,
  })
  @Post('/register')
  async registerInspectionSchedule(
    @Body() body: CreateInspectionScheduleRequest,
  ): Promise<ResponseAPI<void>> {
    await this.inspectionService.registerInspectionSchedule(body);

    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.DELETE_INSPECTION_LIST,
    allowedAllRoles: true,
  })
  @Delete('/:inspectionId')
  async deleteInspection(@Param() inspectionId: string) {
    await this.inspectionService.deleteInspection(inspectionId);
    return { message: ResponseMessage.DELETE };
  }
}
