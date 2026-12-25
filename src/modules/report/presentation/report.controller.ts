import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { HttpStatusCode } from '../../../shared/http/constants/http.constant';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { ReportService } from '../application/report-service';
import { ReportExceptionFilter } from './report-exception.filter';
import {
  PendingReportRequest,
  ReportListRequest,
  ReportSummaryRequest,
  SaveAgencyRequest,
  SaveReportRequest,
  SetManualWindowRequest,
  SetWindowRequest,
} from './report.request';
import {
  PendingReportPageResponse,
  ReportPageResponse,
  ReportSummaryResponse,
  ReportWindowResponse,
  AgencyResponse,
} from './report.response';

type AuthenticatedRequest = { user: UserContextType };

const readers = [Role.ADMIN, Role.LEADER, Role.DEPUTY, Role.INSPECTION_OFFICER];
const writers = [Role.ADMIN, Role.INSPECTION_OFFICER];

@ApiTags('Report')
@UseFilters(ReportExceptionFilter)
@Controller('report')
export class ReportController {
  constructor(private readonly reports: ReportService) {}

  @ApiConfigApp({
    summary: 'List pending reports',
    dataType: PendingReportPageResponse,
    roles: readers,
  })
  @Get('pending')
  async pending(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: PendingReportRequest,
  ): Promise<ResponseAPI<PendingReportPageResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.reports.pending(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'List submitted reports',
    dataType: ReportPageResponse,
    roles: readers,
  })
  @Get()
  async list(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: ReportListRequest,
  ): Promise<ResponseAPI<ReportPageResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.reports.list(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Summarize reports',
    dataType: ReportSummaryResponse,
    roles: readers,
  })
  @Get('summary')
  async summary(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: ReportSummaryRequest,
  ): Promise<ResponseAPI<ReportSummaryResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.reports.summary(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Get the reporting window',
    dataType: ReportWindowResponse,
    roles: readers,
  })
  @Get('window')
  async getWindow(): Promise<ResponseAPI<ReportWindowResponse>> {
    return { message: ResponseMessage.GET, data: await this.reports.window() };
  }

  @ApiConfigApp({
    summary: 'Set the daily open and lock times',
    dataType: ReportWindowResponse,
    roles: [Role.ADMIN],
  })
  @Put('window')
  async setWindow(
    @Req() { user }: AuthenticatedRequest,
    @Body() body: SetWindowRequest,
  ): Promise<ResponseAPI<ReportWindowResponse>> {
    const data = await this.reports.setWindow(user, body);
    return { message: ResponseMessage.UPDATE, data };
  }

  @ApiConfigApp({
    summary: 'Open or lock reporting now',
    dataType: ReportWindowResponse,
    roles: [Role.ADMIN],
  })
  @Put('window/manual')
  async setManualWindow(
    @Req() { user }: AuthenticatedRequest,
    @Body() { isOpen }: SetManualWindowRequest,
  ): Promise<ResponseAPI<ReportWindowResponse>> {
    const data = await this.reports.setManual(user, isOpen);
    return { message: ResponseMessage.UPDATE, data };
  }

  @ApiConfigApp({
    summary: 'Get selectable coordinating agencies',
    dataType: [AgencyResponse],
    roles: readers,
  })
  @Get('agencies')
  async getAgencies(): Promise<ResponseAPI<AgencyResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.reports.agencies(),
    };
  }

  @ApiConfigApp({
    summary: 'Add a coordinating agency',
    status: HttpStatusCode.CREATED,
    roles: [Role.ADMIN],
  })
  @Post('agencies')
  async addAgency(
    @Req() { user }: AuthenticatedRequest,
    @Body() { name }: SaveAgencyRequest,
  ): Promise<ResponseAPI<void>> {
    await this.reports.addAgency(user, name);
    return { message: ResponseMessage.CREATE };
  }

  @ApiConfigApp({
    summary: 'Rename a coordinating agency',
    roles: [Role.ADMIN],
  })
  @Put('agencies/:agencyId')
  async renameAgency(
    @Req() { user }: AuthenticatedRequest,
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
    @Body() { name }: SaveAgencyRequest,
  ): Promise<ResponseAPI<void>> {
    await this.reports.renameAgency(user, agencyId, name);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({
    summary: 'Remove a coordinating agency from the choices',
    roles: [Role.ADMIN],
  })
  @Delete('agencies/:agencyId')
  async retireAgency(
    @Req() { user }: AuthenticatedRequest,
    @Param('agencyId', ParseUUIDPipe) agencyId: string,
  ): Promise<ResponseAPI<void>> {
    await this.reports.retireAgency(user, agencyId);
    return { message: ResponseMessage.DELETE };
  }

  @ApiConfigApp({ summary: 'Mark a schedule as postponed', roles: writers })
  @Put(':inspectionId/postponed')
  async markPostponed(
    @Req() { user }: AuthenticatedRequest,
    @Param('inspectionId') inspectionId: string,
  ): Promise<ResponseAPI<void>> {
    await this.reports.setPostponed(user, inspectionId, true);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({ summary: 'Clear the postponed mark', roles: writers })
  @Delete(':inspectionId/postponed')
  async clearPostponed(
    @Req() { user }: AuthenticatedRequest,
    @Param('inspectionId') inspectionId: string,
  ): Promise<ResponseAPI<void>> {
    await this.reports.setPostponed(user, inspectionId, false);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({ summary: 'Save an inspection report', roles: writers })
  @Put(':inspectionId')
  async save(
    @Req() { user }: AuthenticatedRequest,
    @Param('inspectionId') inspectionId: string,
    @Body() body: SaveReportRequest,
  ): Promise<ResponseAPI<void>> {
    await this.reports.save(user, inspectionId, body);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({ summary: 'Delete an inspection report', roles: writers })
  @ApiQuery({ name: 'withPenalty', required: false, type: Boolean })
  @Delete(':inspectionId')
  async remove(
    @Req() { user }: AuthenticatedRequest,
    @Param('inspectionId') inspectionId: string,
    @Query('withPenalty') withPenalty?: string,
  ): Promise<ResponseAPI<void>> {
    await this.reports.remove(user, inspectionId, withPenalty === 'true');
    return { message: ResponseMessage.DELETE };
  }
}
