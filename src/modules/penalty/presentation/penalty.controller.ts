import { TableColumnExceptionFilter } from '../../table-column/presentation/table-column-exception.filter';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { ReportSummaryRequest } from '../../report/presentation/report.request';
import { PenaltyService } from '../application/penalty-service';
import { PenaltyExceptionFilter } from './penalty-exception.filter';
import { PenaltyListRequest } from './penalty.request';
import { SavePenaltyRequest } from './save-penalty.request';
import { PenaltyPageResponse, PenaltySummaryResponse } from './penalty.swagger';

type AuthenticatedRequest = { user: UserContextType };

const readers = [Role.ADMIN, Role.LEADER, Role.DEPUTY, Role.INSPECTION_OFFICER];
const writers = [Role.ADMIN, Role.INSPECTION_OFFICER];

@ApiTags('Xử phạt')
@UseFilters(PenaltyExceptionFilter, TableColumnExceptionFilter)
@Controller('penalty')
export class PenaltyController {
  constructor(private readonly penalties: PenaltyService) {}

  @ApiConfigApp({
    summary: 'Danh sách xử phạt',
    roles: readers,
    dataType: PenaltyPageResponse,
  })
  @Get()
  async list(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: PenaltyListRequest,
  ): Promise<ResponseAPI<PenaltyPageResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.penalties.list(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Tổng hợp xử phạt',
    roles: readers,
    dataType: PenaltySummaryResponse,
  })
  @Get('summary')
  async summary(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: ReportSummaryRequest,
  ): Promise<ResponseAPI<PenaltySummaryResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.penalties.summary(user, query),
    };
  }

  @ApiConfigApp({ summary: 'Lưu thông tin xử phạt', roles: writers })
  @Put(':inspectionId')
  async save(
    @Req() { user }: AuthenticatedRequest,
    @Param('inspectionId') inspectionId: string,
    @Body() body: SavePenaltyRequest,
  ): Promise<ResponseAPI<void>> {
    await this.penalties.save(user, inspectionId, body);
    return { message: ResponseMessage.UPDATE };
  }

  @ApiConfigApp({ summary: 'Xóa thông tin xử phạt', roles: writers })
  @Delete(':inspectionId')
  async remove(
    @Req() { user }: AuthenticatedRequest,
    @Param('inspectionId') inspectionId: string,
  ): Promise<ResponseAPI<void>> {
    await this.penalties.remove(user, inspectionId);
    return { message: ResponseMessage.DELETE };
  }
}
