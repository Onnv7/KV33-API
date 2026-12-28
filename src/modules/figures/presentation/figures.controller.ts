import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { TableColumnExceptionFilter } from '../../table-column/presentation/table-column-exception.filter';
import { FiguresService } from '../application/figures-service';
import { figuresReaders, figuresWriters } from '../domain/figures-rules';
import { FiguresExceptionFilter } from './figures-exception.filter';
import {
  FiguresDayRequest,
  FiguresSummaryRequest,
  SaveFiguresRequest,
} from './figures.request';
import { FiguresDayResponse, FiguresSummaryResponse } from './figures.swagger';

type AuthenticatedRequest = { user: UserContextType };

@ApiTags('Số liệu ngày')
@UseFilters(FiguresExceptionFilter, TableColumnExceptionFilter)
@Controller('figures')
export class FiguresController {
  constructor(private readonly figures: FiguresService) {}

  @ApiConfigApp({
    summary: 'Xem số liệu ngày',
    roles: figuresReaders,
    dataType: FiguresDayResponse,
  })
  @Get()
  async day(
    @Req() { user }: AuthenticatedRequest,
    @Query() { day }: FiguresDayRequest,
  ): Promise<ResponseAPI<FiguresDayResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.figures.day(user, day),
    };
  }

  @ApiConfigApp({
    summary: 'Tổng hợp số liệu ngày',
    roles: figuresReaders,
    dataType: FiguresSummaryResponse,
  })
  @Get('summary')
  async summary(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: FiguresSummaryRequest,
  ): Promise<ResponseAPI<FiguresSummaryResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.figures.summary(user, query),
    };
  }

  @ApiConfigApp({
    summary: 'Cập nhật số liệu ngày',
    roles: figuresWriters,
    dataType: FiguresDayResponse,
  })
  @ApiParam({ name: 'day', schema: { type: 'string', format: 'date' } })
  @Put(':day')
  async save(
    @Req() { user }: AuthenticatedRequest,
    @Param('day') day: string,
    @Body() body: SaveFiguresRequest,
  ): Promise<ResponseAPI<FiguresDayResponse>> {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.figures.save(user, day, body),
    };
  }
}
