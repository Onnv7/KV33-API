import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { FiguresReminderService } from '../application/figures-reminder-service';
import { validateFiguresReminder } from '../domain/figures-reminder';
import {
  FiguresReminderOutcomeResponse,
  FiguresReminderResponse,
} from './figures-reminder.swagger';
import { NotifyExceptionFilter } from './notify-exception.filter';

const roles = [Role.ADMIN];

@ApiTags('Cài đặt')
@ApiBearerAuth()
@UseFilters(NotifyExceptionFilter)
@Controller('settings/figures-reminder')
export class FiguresReminderController {
  constructor(private readonly reminder: FiguresReminderService) {}

  @Get()
  @ApiConfigApp({
    summary: 'Xem cài đặt nhắc nhập số liệu ngày',
    roles,
    dataType: FiguresReminderResponse,
  })
  async settings() {
    return {
      message: ResponseMessage.GET,
      data: await this.reminder.settings(),
    };
  }

  @Put()
  @ApiBody({ type: FiguresReminderResponse })
  @ApiConfigApp({
    summary: 'Lưu cài đặt nhắc nhập số liệu ngày',
    roles,
    dataType: FiguresReminderResponse,
  })
  async save(
    @Req() { user }: { user: UserContextType },
    @Body() body: unknown,
  ) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.reminder.save(user.id, validateFiguresReminder(body)),
    };
  }

  @Post('run')
  @ApiConfigApp({
    summary: 'Gửi tin nhắc nhập số liệu ngày ngay',
    roles,
    dataType: FiguresReminderOutcomeResponse,
  })
  async run() {
    return {
      message: ResponseMessage.CREATE,
      data: await this.reminder.runNow(),
    };
  }
}
