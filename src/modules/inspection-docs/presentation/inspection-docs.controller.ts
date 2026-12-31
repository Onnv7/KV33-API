import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { InspectionDocsService } from '../application/inspection-docs-service';
import { TextEditsRequest } from '../../daily-word/presentation/daily-word.swagger';
import { textEdits } from '../../daily-word/presentation/text-edits.request';
import {
  InspectionDocsError,
  maxTemplateSize,
} from '../domain/inspection-docs';
import { InspectionDocsExceptionFilter } from './inspection-docs-exception.filter';
import {
  generateCommand,
  officerId,
  templateKind,
} from './inspection-docs.request';
import {
  adminRoles,
  ApiBinaryFile,
  ApiTemplateKind,
  DefaultsResponse,
  GenerateRequest,
  TemplateOutlineResponse,
  TemplateResponse,
  wordMime,
  zipMime,
} from './inspection-docs.swagger';

function sendFile(
  response: Response,
  mime: string,
  { file, fileName }: { file: Buffer; fileName: string },
) {
  response.append('Access-Control-Expose-Headers', 'Content-Disposition');
  response.attachment(fileName).type(mime).send(file);
}

function uploadedName(file?: Express.Multer.File) {
  const decoded =
    file && Buffer.from(file.originalname, 'latin1').toString('utf8');
  return decoded?.includes('\uFFFD') ? file?.originalname : decoded;
}

@ApiTags('Hồ sơ đăng ký kiểm tra')
@UseFilters(InspectionDocsExceptionFilter)
@Controller('inspection-docs')
export class InspectionDocsController {
  constructor(private readonly docs: InspectionDocsService) {}

  @Get('defaults')
  @ApiConfigApp({
    summary: 'Xem giá trị điền lần trước',
    allowedAllRoles: true,
    dataType: DefaultsResponse,
  })
  @ApiQuery({ name: 'officerId', required: false })
  async defaults(
    @Req() request: { user: UserContextType },
    @Query('officerId') officer: unknown,
  ) {
    return {
      message: ResponseMessage.GET,
      data: await this.docs.defaults(request.user, officerId(officer)),
    };
  }

  @Post('generate')
  @ApiBody({ type: GenerateRequest })
  @ApiBinaryFile('Tạo bộ hồ sơ đăng ký kiểm tra (ZIP)', zipMime)
  async generate(
    @Req() request: { user: UserContextType },
    @Body() body: unknown,
    @Res() response: Response,
  ) {
    sendFile(
      response,
      zipMime,
      await this.docs.generate(request.user, generateCommand(body)),
    );
  }

  @Get('templates')
  @ApiConfigApp({
    summary: 'Xem danh sách mẫu đăng ký kiểm tra',
    roles: adminRoles,
    dataType: [TemplateResponse],
  })
  async templates() {
    return { message: ResponseMessage.GET, data: await this.docs.templates() };
  }

  @Put('templates/:kind')
  @ApiTemplateKind()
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
    summary: 'Tải lên mẫu đăng ký kiểm tra',
    roles: adminRoles,
    dataType: [TemplateResponse],
  })
  async upload(
    @Param('kind') kind: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.docs.upload(
        templateKind(kind),
        file?.buffer,
        uploadedName(file),
      ),
    };
  }

  @Post('templates/:kind/reset')
  @HttpCode(HttpStatus.OK)
  @ApiTemplateKind()
  @ApiConfigApp({
    summary: 'Khôi phục mẫu đăng ký kiểm tra mặc định',
    roles: adminRoles,
    dataType: [TemplateResponse],
  })
  async reset(@Param('kind') kind: string) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.docs.reset(templateKind(kind)),
    };
  }

  @Get('templates/:kind/outline')
  @ApiTemplateKind()
  @ApiConfigApp({
    summary: 'Xem chữ của mẫu đăng ký kiểm tra để sửa',
    roles: adminRoles,
    dataType: TemplateOutlineResponse,
  })
  async outline(@Param('kind') kind: string) {
    return {
      message: ResponseMessage.GET,
      data: await this.docs.outline(templateKind(kind)),
    };
  }

  @Put('templates/:kind/text')
  @ApiTemplateKind()
  @ApiBody({ type: TextEditsRequest })
  @ApiConfigApp({
    summary: 'Sửa chữ trong mẫu đăng ký kiểm tra',
    roles: adminRoles,
    dataType: TemplateOutlineResponse,
  })
  async editText(@Param('kind') kind: string, @Body() body: unknown) {
    const target = templateKind(kind);
    return {
      message: ResponseMessage.UPDATE,
      data: await this.docs.editText(
        target,
        textEdits(body, (message) => new InspectionDocsError(message)),
      ),
    };
  }

  @Post('templates/:kind/restore')
  @HttpCode(HttpStatus.OK)
  @ApiTemplateKind()
  @ApiConfigApp({
    summary: 'Khôi phục bản trước của mẫu đăng ký kiểm tra',
    roles: adminRoles,
    dataType: TemplateOutlineResponse,
  })
  async restore(@Param('kind') kind: string) {
    return {
      message: ResponseMessage.UPDATE,
      data: await this.docs.restore(templateKind(kind)),
    };
  }

  @Get('templates/:kind/file')
  @ApiTemplateKind()
  @ApiBinaryFile('Tải tệp mẫu đăng ký kiểm tra', wordMime, adminRoles)
  async file(@Param('kind') kind: string, @Res() response: Response) {
    sendFile(
      response,
      wordMime,
      await this.docs.templateFile(templateKind(kind)),
    );
  }
}
