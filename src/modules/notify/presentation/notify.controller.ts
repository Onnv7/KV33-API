import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiQuery, ApiTags } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { SensitiveResponse } from '../../../shared/http/sensitive-route';
import { SourcesResponse } from '../../daily-word/presentation/daily-word.swagger';
import { NotifyService } from '../application/notify-service';
import {
  NotifyError,
  objectOf,
  optionalToken,
  reminderKind,
  requiredText,
  validateCommand,
  validateCommandContent,
  validateReminders,
} from '../domain/notify-settings';
import { NotifyExceptionFilter } from './notify-exception.filter';
import {
  CommandPreviewRequest,
  CommandRequest,
  CommandResponse,
  LinkResponse,
  LogPageResponse,
  ReminderResponse,
  SettingsRequest,
  SettingsResponse,
  TemplateResponse,
  TestRequest,
  TextPreviewRequest,
  TextRequest,
  VerifyRequest,
  VerifyResponse,
} from './notify.swagger';

const roles = [Role.ADMIN];

function identifier(value: unknown) {
  if (typeof value !== 'string' || !isUUID(value)) {
    throw new NotifyError('Mã định danh không hợp lệ.');
  }
  return value;
}

function previewAccountId(value: unknown) {
  return value === undefined ? undefined : identifier(value);
}

function pageNumber(value: unknown, fallback: number, max: number) {
  if (value === undefined) return fallback;
  const number =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : 0;
  if (number < 1 || number > max)
    throw new NotifyError('Thông số phân trang không hợp lệ.');
  return number;
}

@ApiTags('Bot thông báo Zalo')
@ApiBearerAuth()
@SensitiveResponse()
@UseFilters(NotifyExceptionFilter)
@Controller('notify/zalo')
export class NotifyController {
  constructor(private readonly notify: NotifyService) {}

  @Get('settings')
  @Header('Cache-Control', 'no-store')
  @ApiConfigApp({
    summary: 'Xem cài đặt bot Zalo',
    roles,
    dataType: SettingsResponse,
  })
  async settings() {
    return { message: ResponseMessage.GET, data: await this.notify.settings() };
  }

  @Put('settings')
  @Header('Cache-Control', 'no-store')
  @ApiBody({ type: SettingsRequest })
  @ApiConfigApp({
    summary: 'Lưu cài đặt bot Zalo',
    roles,
    dataType: SettingsResponse,
  })
  async updateSettings(@Body() body: unknown) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.notify.updateSettings(body),
    };
  }

  @Post('verify')
  @ApiBody({ type: VerifyRequest, required: false })
  @ApiConfigApp({
    summary: 'Xác minh token bot Zalo',
    roles,
    dataType: VerifyResponse,
  })
  async verify(@Body() body?: unknown) {
    const token =
      body === undefined ? undefined : optionalToken(objectOf(body).token);
    return {
      message: ResponseMessage.GET,
      data: await this.notify.verify(token),
    };
  }

  @Post('test')
  @ApiBody({ type: TestRequest })
  @ApiConfigApp({
    summary: 'Gửi tin nhắn thử',
    roles,
    status: HttpStatus.NO_CONTENT,
  })
  test(@Body() body: unknown) {
    const { accountId, text } = objectOf(body);
    return this.notify.test(
      identifier(accountId),
      requiredText(text, 'Tin nhắn', 12000),
    );
  }

  @Get('links')
  @ApiConfigApp({
    summary: 'Xem tài khoản đã liên kết',
    roles,
    dataType: [LinkResponse],
  })
  async links() {
    return { message: ResponseMessage.GET, data: await this.notify.links() };
  }

  @Put('links/:id/reminders')
  @ApiBody({ type: [ReminderResponse] })
  @ApiConfigApp({
    summary: 'Cập nhật nhắc việc của tài khoản',
    roles,
    dataType: LinkResponse,
  })
  async updateReminders(@Param('id') id: string, @Body() body: unknown) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.notify.updateReminders(
        identifier(id),
        validateReminders(body),
      ),
    };
  }

  @Delete('links/:id')
  @ApiConfigApp({
    summary: 'Gỡ liên kết Zalo của tài khoản',
    roles,
    status: HttpStatus.NO_CONTENT,
  })
  removeLink(@Param('id') id: string) {
    return this.notify.removeLink(identifier(id));
  }

  @Get('templates')
  @ApiConfigApp({
    summary: 'Xem mẫu tin nhắn',
    roles,
    dataType: [TemplateResponse],
  })
  async templates() {
    return {
      message: ResponseMessage.GET,
      data: await this.notify.templates(),
    };
  }

  @Put('templates/:kind')
  @ApiBody({ type: TextRequest })
  @ApiConfigApp({
    summary: 'Lưu mẫu tin nhắn',
    roles,
    dataType: TemplateResponse,
  })
  async updateTemplate(@Param('kind') kind: string, @Body() body: unknown) {
    const text = requiredText(objectOf(body).text, 'Mẫu tin nhắn', 12000);
    return {
      message: ResponseMessage.UPDATE,
      data: await this.notify.updateTemplate(reminderKind(kind), text),
    };
  }

  @Post('templates/:kind/preview')
  @ApiBody({ type: TextPreviewRequest })
  @ApiConfigApp({
    summary: 'Xem trước mẫu tin nhắn',
    roles,
    dataType: TextRequest,
  })
  async previewTemplate(
    @Param('kind') kind: string,
    @Body() body: unknown,
    @Req() { user }: { user: UserContextType },
  ) {
    reminderKind(kind);
    const { text, accountId } = objectOf(body);
    return {
      message: ResponseMessage.GET,
      data: await this.notify.preview(
        requiredText(text, 'Mẫu tin nhắn', 12000),
        previewAccountId(accountId),
        user.id,
      ),
    };
  }

  @Get('commands')
  @ApiConfigApp({ summary: 'Xem lệnh bot', roles, dataType: [CommandResponse] })
  async commands() {
    return { message: ResponseMessage.GET, data: await this.notify.commands() };
  }

  @Get('commands/sources')
  @ApiConfigApp({
    summary: 'Xem nguồn dữ liệu cho khối của lệnh',
    roles,
    dataType: SourcesResponse,
  })
  async commandSources() {
    return {
      message: ResponseMessage.GET,
      data: { sources: await this.notify.sources() },
    };
  }

  @Post('commands')
  @ApiBody({ type: CommandRequest })
  @ApiConfigApp({
    summary: 'Tạo lệnh bot',
    roles,
    status: HttpStatus.CREATED,
    dataType: CommandResponse,
  })
  async createCommand(@Body() body: unknown) {
    return {
      message: ResponseMessage.CREATE,
      data: await this.notify.saveCommand(validateCommand(body)),
    };
  }

  @Put('commands/:id')
  @ApiBody({ type: CommandRequest })
  @ApiConfigApp({
    summary: 'Cập nhật lệnh bot',
    roles,
    dataType: CommandResponse,
  })
  async updateCommand(@Param('id') id: string, @Body() body: unknown) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.notify.saveCommand(
        validateCommand(body),
        identifier(id),
      ),
    };
  }

  @Delete('commands/:id')
  @ApiConfigApp({
    summary: 'Xóa lệnh bot',
    roles,
    status: HttpStatus.NO_CONTENT,
  })
  removeCommand(@Param('id') id: string) {
    return this.notify.removeCommand(identifier(id));
  }

  @Post('commands/preview')
  @ApiBody({ type: CommandPreviewRequest })
  @ApiConfigApp({
    summary: 'Xem trước câu trả lời của lệnh',
    roles,
    dataType: TextRequest,
  })
  async previewCommand(
    @Body() body: unknown,
    @Req() { user }: { user: UserContextType },
  ) {
    const { accountId } = objectOf(body);
    const command = validateCommandContent(body);
    return {
      message: ResponseMessage.GET,
      data: await this.notify.preview(
        command.reply,
        previewAccountId(accountId),
        user.id,
        command,
      ),
    };
  }

  @Get('logs')
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiConfigApp({
    summary: 'Xem nhật ký gửi tin',
    roles,
    dataType: LogPageResponse,
  })
  async logs(
    @Query('page') page?: unknown,
    @Query('pageSize') pageSize?: unknown,
  ) {
    return {
      message: ResponseMessage.GET,
      data: await this.notify.logs(
        pageNumber(page, 1, 1000000),
        pageNumber(pageSize, 20, 100),
      ),
    };
  }
}
