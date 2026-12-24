import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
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
  InspectionAccountListRequest,
  InspectionListRequest,
} from './payload/request.payload';
import { InspectionService } from './application/inspection-service';
import { InspectionExceptionFilter } from './inspection-exception.filter';
import { AppController } from '../../app.controller';
import { ResponseMessage } from '../../common/constant/response.constant';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ApiQueryURL } from '../../common/decorator/query-swagger.decorator';
import { Role } from '../../common/constant/enum.constant';
import { ResponseAPI } from '../../common/model/response-api.model';
import {
  GetInspectionScheduleList,
  InspectionRegistrationBatch,
} from './payload/response.payload';
import type { UserContextType } from '../../provider/auth-context.provider';

@ApiTags('INSPECTION')
@Controller('inspection')
@UseFilters(InspectionExceptionFilter)
export class InspectionController extends AppController {
  constructor(private readonly inspectionService: InspectionService) {
    super();
  }

  @ApiConfigApp({
    summary: 'Get the open batch for inspection registration',
    allowedAllRoles: true,
    dataType: InspectionRegistrationBatch,
  })
  @Get('/registration-batch')
  async getRegistrationBatch(): Promise<
    ResponseAPI<InspectionRegistrationBatch | null>
  > {
    return {
      message: ResponseMessage.GET,
      data: await this.inspectionService.getRegistrationBatch(),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.CREATE_INSPECTION_REPORT,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Patch('/create-report')
  async createInspectionReport(
    @Req() request: { user: UserContextType },
    @Body() body: CreateInspectionReportRequest,
  ): Promise<ResponseAPI<void>> {
    await this.inspectionService.createReport(request.user.id, body);
    return { message: ResponseMessage.GET };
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
    @Query() { statusList, ...query }: InspectionAccountListRequest,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.list({
      ...query,
      statuses: statusList,
    });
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
    @Req() request: { user: UserContextType },
    @Query() { statusList, ...query }: InspectionListRequest,
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.listByAccount(
      request.user.id,
      accountId,
      {
        ...query,
        statuses: statusList,
      },
    );
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.GET_INSPECTION_SCHEDULE_LIST,
    allowedAllRoles: true,
  })
  @ApiQueryURL([
    ...SwaggerQuery.PAGING,
    SwaggerQuery.KEY,
    SwaggerQuery.FROM_DATE,
    SwaggerQuery.TO_DATE,
    SwaggerQuery.INSPECTION_STATUS_LIST,
  ])
  @Get('/mine')
  async getMyInspectionSchedules(
    @Req() request: { user: UserContextType },
    @Query() { statusList, ...query }: InspectionListRequest,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.list({
      ...query,
      statuses: statusList,
      accountId: request.user.id,
      newestFirst: true,
    });
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.CREATE_INSPECTION_SCHEDULE,
    allowedAllRoles: true,
  })
  @Post('/register')
  async registerInspectionSchedule(
    @Req() request: { user: UserContextType },
    @Body() body: CreateInspectionScheduleRequest,
  ): Promise<ResponseAPI<void>> {
    await this.inspectionService.register(request.user.id, body);

    return { message: ResponseMessage.CREATE };
  }
}
