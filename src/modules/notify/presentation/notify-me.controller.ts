import {
  Controller,
  Delete,
  Get,
  Header,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
  UseFilters,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { UserContextType } from '../../../shared/auth-context/auth-context.provider';
import { ResponseMessage } from '../../../shared/http/constants/response.constant';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { SensitiveResponse } from '../../../shared/http/sensitive-route';
import { NotifyService } from '../application/notify-service';
import { NotifyExceptionFilter } from './notify-exception.filter';
import { CodeResponse, MyLinksResponse } from './notify.swagger';

function accountId({ user }: { user?: UserContextType }) {
  if (!user) throw new UnauthorizedException('Vui lòng đăng nhập.');
  return user.id;
}

@ApiTags('Liên kết bot thông báo')
@ApiBearerAuth()
@SensitiveResponse()
@UseFilters(NotifyExceptionFilter)
@Controller('notify/me')
export class NotifyMeController {
  constructor(private readonly notify: NotifyService) {}

  @Get('links')
  @ApiConfigApp({
    summary: 'Xem liên kết Zalo của tài khoản',
    dataType: MyLinksResponse,
  })
  async links(@Req() request: { user?: UserContextType }) {
    return {
      message: ResponseMessage.GET,
      data: await this.notify.myLinks(accountId(request)),
    };
  }

  @Post('zalo/code')
  @Header('Cache-Control', 'no-store')
  @ApiConfigApp({ summary: 'Cấp mã liên kết Zalo', dataType: CodeResponse })
  async issueCode(@Req() request: { user?: UserContextType }) {
    return {
      message: ResponseMessage.CREATE,
      data: await this.notify.issueCode(accountId(request)),
    };
  }

  @Delete('zalo')
  @ApiConfigApp({
    summary: 'Hủy liên kết Zalo của tài khoản',
    status: HttpStatus.NO_CONTENT,
  })
  unlink(@Req() request: { user?: UserContextType }) {
    return this.notify.unlinkMe(accountId(request));
  }
}
