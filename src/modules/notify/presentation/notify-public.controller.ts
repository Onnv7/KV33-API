import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  Post,
  Res,
  StreamableFile,
  UseFilters,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { SkipJwt } from '../../../shared/http/guards/jwt.guard';
import { DailyWordError } from '../../daily-word/domain/daily-word';
import { DiskReportStorage } from '../../daily-word/infrastructure/disk-report-storage';
import { wordMime } from '../../daily-word/presentation/daily-word.swagger';
import { NotifyRenderer } from '../application/notify-renderer';
import { NotifyRuntime } from '../application/notify-runtime';
import { NotifyError } from '../domain/notify-settings';
import { NotifyExceptionFilter } from './notify-exception.filter';

function missingFile() {
  return new NotifyError('Không tìm thấy tệp báo cáo Word.', 'not-found');
}

@ApiTags('Bot thông báo Zalo')
@UseFilters(NotifyExceptionFilter)
@Controller('notify')
export class NotifyPublicController {
  private readonly logger = new Logger(NotifyPublicController.name);

  constructor(
    private readonly notify: NotifyRuntime,
    private readonly renderer: NotifyRenderer,
    private readonly reports: DiskReportStorage,
  ) {}

  @Post('zalo/webhook/:secret')
  @SkipJwt()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Nhận sự kiện từ bot Zalo' })
  @ApiOkResponse()
  async webhook(@Param('secret') secret: string, @Body() body: unknown) {
    try {
      await this.notify.webhook(secret, body);
    } catch {
      this.logger.warn('Không thể xử lý tin nhắn Zalo qua webhook.');
    }
  }

  @Get('files/:token')
  @SkipJwt()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Tải báo cáo Word bằng liên kết có chữ ký' })
  @ApiProduces(wordMime)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({
    description: 'Liên kết hết hạn hoặc không tìm thấy tệp báo cáo.',
  })
  async file(
    @Param('token') token: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const id = this.renderer.reportId(token, new Date());
    if (!id) throw missingFile();
    try {
      const { file, fileName } = await this.reports.stream(id);
      response.attachment(fileName);
      return new StreamableFile(file, { type: wordMime });
    } catch (error) {
      if (error instanceof DailyWordError) throw missingFile();
      throw error;
    }
  }
}
