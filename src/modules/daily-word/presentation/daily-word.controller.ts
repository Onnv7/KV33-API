import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '../../../shared/domain/enums';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  DailyWordService,
  maxTemplateSize,
} from '../application/daily-word-service';
import { DailyWordExceptionFilter } from './daily-word-exception.filter';
import {
  ApiReportDate,
  ApiWordFile,
  OutlineResponse,
  ReportFileResponse,
  SourcesResponse,
  TemplateResponse,
  TemplateSettingsRequest,
  TextEditsRequest,
  warningsHeader,
  wordMime,
} from './daily-word.swagger';
import { templateSettings } from './template-settings.request';
import { textEdits } from './text-edits.request';

const roles = [Role.ADMIN];

function sendWord(
  response: Response,
  { file, fileName }: { file: Buffer; fileName: string },
) {
  response.append('Access-Control-Expose-Headers', 'Content-Disposition');
  response.attachment(fileName).type(wordMime).send(file);
}

@ApiTags('Báo cáo ngày Word')
@UseFilters(DailyWordExceptionFilter)
@Controller('daily-word')
export class DailyWordController {
  constructor(private readonly reports: DailyWordService) {}

  @Get('template')
  @ApiConfigApp({
    summary: 'Xem thiết lập mẫu báo cáo Word',
    roles,
    dataType: TemplateResponse,
  })
  async getTemplate() {
    return {
      message: ResponseMessage.GET,
      data: await this.reports.getTemplate(),
    };
  }

  @Put('template')
  @ApiBody({ type: TemplateSettingsRequest })
  @ApiConfigApp({
    summary: 'Lưu thiết lập mẫu báo cáo Word',
    roles,
    dataType: TemplateResponse,
  })
  async updateTemplate(@Body() body: unknown) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.reports.updateTemplate(templateSettings(body)),
    };
  }

  @Post('template/file')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: maxTemplateSize + 1, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiConfigApp({
    summary: 'Tải lên tệp mẫu Word',
    roles,
    dataType: TemplateResponse,
  })
  async upload(@UploadedFile() file?: Express.Multer.File) {
    const decoded =
      file && Buffer.from(file.originalname, 'latin1').toString('utf8');
    const fileName = decoded?.includes('\uFFFD') ? file.originalname : decoded;
    return {
      message: ResponseMessage.UPDATE,
      data: await this.reports.upload(file?.buffer, fileName),
    };
  }

  @Put('template/text')
  @ApiBody({ type: TextEditsRequest })
  @ApiConfigApp({
    summary: 'Sửa chữ trong tệp mẫu Word',
    roles,
    dataType: TemplateResponse,
  })
  async editText(@Body() body: unknown) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.reports.editText(textEdits(body)),
    };
  }

  @Post('template/restore')
  @HttpCode(HttpStatus.OK)
  @ApiConfigApp({
    summary: 'Khôi phục bản trước của tệp mẫu Word',
    roles,
    dataType: TemplateResponse,
  })
  async restore() {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.reports.restore(),
    };
  }

  @Get('template/file')
  @ApiWordFile('Tải xuống tệp mẫu Word')
  async templateFile(@Res() response: Response) {
    sendWord(response, await this.reports.templateFile());
  }

  @Post('template/reset')
  @HttpCode(HttpStatus.OK)
  @ApiConfigApp({
    summary: 'Khôi phục tệp mẫu và cấu hình mặc định',
    roles,
    dataType: TemplateResponse,
  })
  async resetTemplate() {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.reports.reset(),
    };
  }

  @Get('sources')
  @ApiConfigApp({
    summary: 'Danh sách nguồn và cột báo cáo Word',
    roles,
    dataType: SourcesResponse,
  })
  async sources() {
    return { message: ResponseMessage.GET, data: await this.reports.sources() };
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ApiReportDate()
  @ApiWordFile('Xem trước báo cáo Word', true)
  async preview(
    @Query('date') date: string | undefined,
    @Res() response: Response,
  ) {
    const output = await this.reports.preview(date);
    if (output.warnings.length) {
      response.setHeader(
        warningsHeader,
        encodeURIComponent(output.warnings.join('\n')),
      );
      response.append('Access-Control-Expose-Headers', warningsHeader);
    }
    sendWord(response, output);
  }

  @Post('outline')
  @ApiReportDate()
  @ApiBody({ type: TemplateSettingsRequest })
  @ApiConfigApp({
    summary: 'Xem cấu trúc mẫu báo cáo Word và số liệu theo ngày',
    roles,
    dataType: OutlineResponse,
  })
  async outline(@Body() body: unknown, @Query('date') date?: string) {
    return {
      message: ResponseMessage.GET,
      data: await this.reports.outline(templateSettings(body), date),
    };
  }

  @Post('reports')
  @ApiReportDate()
  @ApiConfigApp({
    summary: 'Tạo báo cáo Word',
    roles,
    status: HttpStatus.CREATED,
    dataType: ReportFileResponse,
  })
  async create(@Query('date') date?: string) {
    return {
      message: ResponseMessage.CREATE,
      data: await this.reports.create(date),
    };
  }

  @Get('reports')
  @ApiConfigApp({
    summary: 'Danh sách tệp báo cáo Word đã tạo hôm nay',
    roles,
    dataType: [ReportFileResponse],
  })
  async list() {
    return { message: ResponseMessage.GET, data: await this.reports.list() };
  }

  @Get('reports/:id/file')
  @ApiWordFile('Tải xuống tệp báo cáo Word')
  async reportFile(@Param('id') id: string, @Res() response: Response) {
    sendWord(response, await this.reports.reportFile(id));
  }

  @Delete('reports/:id')
  @ApiConfigApp({ summary: 'Xóa tệp báo cáo Word', roles })
  async remove(@Param('id') id: string) {
    await this.reports.deleteReport(id);
    return { message: ResponseMessage.DELETE };
  }
}
