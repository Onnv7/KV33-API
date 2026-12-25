import {
  SwaggerSummary,
  SwaggerQuery as LocalSwaggerQuery,
} from './inspection.swagger';
import {
  Body,
  Controller,
  Get,
  Delete,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import {
  SwaggerQuery,
  SwaggerConstant,
} from '../../../shared/http/constants/swagger.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  ImportSchedulesRequest,
  CreateInspectionReportRequest,
  CreateInspectionScheduleRequest,
  UpdateInspectionScheduleRequest,
  InspectionStatisticsRequest,
  InspectionAccountListRequest,
  InspectionListRequest,
} from './inspection.request';
import { InspectionService } from '../application/inspection-service';
import { InspectionExceptionFilter } from './inspection-exception.filter';
import { AppController } from '../../../shared/http/app.controller';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { ApiQueryURL } from '../../../shared/http/decorators/query-swagger.decorator';
import { Role } from '../../../shared/domain/enums';
import { ResponseAPI } from '../../../shared/http/response.model';
import {
  GetInspectionScheduleList,
  InspectionRegistrationBatch,
} from './inspection.response';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';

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
    LocalSwaggerQuery.FROM_DATE,
    LocalSwaggerQuery.TO_DATE,
    LocalSwaggerQuery.INSPECTION_STATUS_LIST,
    SwaggerQuery.ACCOUNT_ID_OPTIONAL,
  ])
  @Get()
  async getInspectionScheduleList(
    @Req() request: { user: UserContextType },
    @Query() { statusList, ...query }: InspectionAccountListRequest,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.list(request.user, {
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
    LocalSwaggerQuery.FROM_DATE,
    LocalSwaggerQuery.TO_DATE,
    LocalSwaggerQuery.INSPECTION_STATUS_LIST,
  ])
  @Get('/account/:accountId')
  async getInspectionScheduleListByAccount(
    @Req() request: { user: UserContextType },
    @Query() { statusList, ...query }: InspectionListRequest,
    @Param('accountId') accountId: string,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.listByAccount(
      request.user,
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
    LocalSwaggerQuery.FROM_DATE,
    LocalSwaggerQuery.TO_DATE,
    LocalSwaggerQuery.INSPECTION_STATUS_LIST,
  ])
  @Get('/mine')
  async getMyInspectionSchedules(
    @Req() request: { user: UserContextType },
    @Query() { statusList, ...query }: InspectionListRequest,
  ): Promise<ResponseAPI<GetInspectionScheduleList>> {
    const data = await this.inspectionService.list(request.user, {
      ...query,
      statuses: statusList,
      accountId: request.user.id,
      newestFirst: true,
    });
    return { message: ResponseMessage.GET, data };
  }

  @ApiConfigApp({
    summary: 'Import inspection schedules',
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
    status: HttpStatus.OK,
  })
  @Post('import')
  async importSchedules(
    @Req() request: { user: UserContextType },
    @Body() body: ImportSchedulesRequest,
  ) {
    return {
      message: ResponseMessage.CREATE,
      data: await this.inspectionService.importSchedules(request.user, body),
    };
  }

  @ApiConfigApp({
    ...SwaggerSummary.INSPECTION.CREATE_INSPECTION_SCHEDULE,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
    status: HttpStatus.CREATED,
  })
  @Post('/register')
  async registerInspectionSchedule(
    @Req() request: { user: UserContextType },
    @Body() body: CreateInspectionScheduleRequest,
  ): Promise<ResponseAPI<void>> {
    await this.inspectionService.register(request.user, body);

    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    summary: 'Inspection schedule statistics',
    roles: [Role.ADMIN, Role.LEADER, Role.DEPUTY, Role.INSPECTION_OFFICER],
  })
  @Get('statistics')
  async statistics(
    @Req() request: { user: UserContextType },
    @Query() query: InspectionStatisticsRequest,
  ) {
    return {
      message: ResponseMessage.GET,
      data: await this.inspectionService.statistics(request.user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Active inspection officers',
    roles: [Role.ADMIN, Role.LEADER, Role.DEPUTY],
  })
  @Get('officers')
  async officers() {
    return {
      message: ResponseMessage.GET,
      data: await this.inspectionService.officers(),
    };
  }

  @ApiConfigApp({
    summary: 'Update inspection schedule',
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Patch(':inspectionId')
  async updateSchedule(
    @Req() request: { user: UserContextType },
    @Param('inspectionId') id: string,
    @Body() { date, ...change }: UpdateInspectionScheduleRequest,
  ) {
    await this.inspectionService.updateSchedule(request.user, id, {
      ...change,
      day: date,
    });
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({
    summary: 'Delete inspection schedule',
    status: HttpStatus.NO_CONTENT,
    roles: [Role.ADMIN, Role.INSPECTION_OFFICER],
  })
  @Delete(':inspectionId')
  async deleteSchedule(
    @Req() request: { user: UserContextType },
    @Param('inspectionId') id: string,
  ) {
    await this.inspectionService.deleteSchedule(request.user, id);
  }
}
