import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { FiguresRandomService } from '../application/figures-random-service';
import { FiguresRandomExceptionFilter } from './figures-random-exception.filter';
import { SaveFiguresRandomRequest } from './figures-random.request';
import {
  FiguresRandomResponse,
  FiguresRandomRunResponse,
} from './figures-random.swagger';

type AuthenticatedRequest = { user: UserContextType };

@ApiTags('Tạo số liệu ngẫu nhiên')
@UseFilters(FiguresRandomExceptionFilter)
@Controller('figures-random')
export class FiguresRandomController {
  constructor(private readonly figuresRandom: FiguresRandomService) {}

  @ApiConfigApp({
    summary: 'Xem cấu hình số ngẫu nhiên',
    roles: [Role.ADMIN],
    dataType: FiguresRandomResponse,
  })
  @Get()
  async get(
    @Req() { user }: AuthenticatedRequest,
  ): Promise<ResponseAPI<FiguresRandomResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.figuresRandom.get(user),
    };
  }

  @ApiConfigApp({
    summary: 'Lưu cấu hình số ngẫu nhiên',
    roles: [Role.ADMIN],
    dataType: FiguresRandomResponse,
  })
  @Put()
  async update(
    @Req() { user }: AuthenticatedRequest,
    @Body() body: SaveFiguresRandomRequest,
  ): Promise<ResponseAPI<FiguresRandomResponse>> {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.figuresRandom.update(user, body),
    };
  }

  @ApiConfigApp({
    summary: 'Tạo số liệu ngẫu nhiên cho hôm nay',
    roles: [Role.ADMIN],
    dataType: FiguresRandomRunResponse,
  })
  @Post('run')
  async run(
    @Req() { user }: AuthenticatedRequest,
  ): Promise<ResponseAPI<FiguresRandomRunResponse>> {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.figuresRandom.runNow(user),
    };
  }
}
