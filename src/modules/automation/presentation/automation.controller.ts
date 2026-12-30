import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import type { ResponseAPI } from '../../../shared/http/response.model';
import { AutomationService } from '../application/automation-service';
import { nodeTypes } from '../domain/automation';
import { AutomationExceptionFilter } from './automation-exception.filter';
import { SaveAutomationRequest } from './automation.request';
import { AutomationViewResponse } from './automation.swagger';

type AuthenticatedRequest = { user: UserContextType };

@ApiTags('Lịch chạy tự động')
@UseFilters(AutomationExceptionFilter)
@Controller('automation')
export class AutomationController {
  constructor(private readonly automation: AutomationService) {}

  @ApiConfigApp({
    summary: 'Xem sơ đồ lịch chạy tự động',
    roles: [Role.ADMIN],
    dataType: AutomationViewResponse,
  })
  @Get()
  async view(
    @Req() { user }: AuthenticatedRequest,
  ): Promise<ResponseAPI<AutomationViewResponse>> {
    return {
      message: ResponseMessage.GET,
      data: await this.automation.view(user),
    };
  }

  @ApiConfigApp({
    summary: 'Lưu sơ đồ lịch chạy tự động',
    roles: [Role.ADMIN],
    dataType: AutomationViewResponse,
  })
  @Put()
  async save(
    @Req() { user }: AuthenticatedRequest,
    @Body() body: SaveAutomationRequest,
  ): Promise<ResponseAPI<AutomationViewResponse>> {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.automation.save(user, body),
    };
  }

  @ApiConfigApp({
    summary: 'Chạy lại từ thẻ này',
    roles: [Role.ADMIN],
    dataType: AutomationViewResponse,
  })
  @ApiParam({ name: 'type', enum: nodeTypes })
  @Post(':type/rerun')
  async rerun(
    @Req() { user }: AuthenticatedRequest,
    @Param('type') type: string,
  ): Promise<ResponseAPI<AutomationViewResponse>> {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.automation.rerun(user, type),
    };
  }
}
