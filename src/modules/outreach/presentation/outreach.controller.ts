import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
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
import { TableColumnExceptionFilter } from '../../table-column/presentation/table-column-exception.filter';
import { OutreachService } from '../application/outreach-service';
import { outreachReaders, outreachWriters } from '../domain/outreach-rules';
import { OutreachExceptionFilter } from './outreach-exception.filter';
import {
  OutreachListRequest,
  OutreachSummaryRequest,
  SaveOutreachRequest,
} from './outreach.request';
import {
  OutreachOfficerResponse,
  OutreachPageResponse,
  OutreachResponse,
  OutreachSummaryResponse,
} from './outreach.swagger';

type AuthenticatedRequest = { user: UserContextType };

@ApiTags('Tuyên truyền')
@UseFilters(OutreachExceptionFilter, TableColumnExceptionFilter)
@Controller('outreach')
export class OutreachController {
  constructor(private readonly outreach: OutreachService) {}

  @ApiConfigApp({
    summary: 'Danh sách tuyên truyền',
    roles: outreachReaders,
    dataType: OutreachPageResponse,
  })
  @Get()
  async list(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: OutreachListRequest,
  ): Promise<ResponseAPI<OutreachPageResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.outreach.list(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Tổng hợp tuyên truyền',
    roles: outreachReaders,
    dataType: OutreachSummaryResponse,
  })
  @Get('summary')
  async summary(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: OutreachSummaryRequest,
  ): Promise<ResponseAPI<OutreachSummaryResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.outreach.summary(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Danh sách cán bộ tuyên truyền',
    roles: [Role.ADMIN, Role.LEADER, Role.DEPUTY],
    dataType: OutreachOfficerResponse,
  })
  @Get('officers')
  async officers(
    @Req() { user }: AuthenticatedRequest,
  ): Promise<ResponseAPI<OutreachOfficerResponse[]>> {
    return {
      message: ResponseMessage.GET,
      data: await this.outreach.officers(user),
    };
  }

  @ApiConfigApp({
    summary: 'Thêm dòng tuyên truyền',
    status: HttpStatus.CREATED,
    roles: outreachWriters,
    dataType: OutreachResponse,
  })
  @Post()
  async create(
    @Req() { user }: AuthenticatedRequest,
    @Body() body: SaveOutreachRequest,
  ): Promise<ResponseAPI<OutreachResponse>> {
    return {
      message: ResponseMessage.CREATE,
      data: await this.outreach.save(user, null, body),
    };
  }

  @ApiConfigApp({
    summary: 'Cập nhật dòng tuyên truyền',
    roles: outreachWriters,
    dataType: OutreachResponse,
  })
  @Put(':id')
  async update(
    @Req() { user }: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: SaveOutreachRequest,
  ): Promise<ResponseAPI<OutreachResponse>> {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.outreach.save(user, id, body),
    };
  }

  @ApiConfigApp({ summary: 'Xóa dòng tuyên truyền', roles: outreachWriters })
  @Delete(':id')
  async remove(
    @Req() { user }: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<ResponseAPI<void>> {
    await this.outreach.remove(user, id);
    return { message: ResponseMessage.DELETE };
  }
}
