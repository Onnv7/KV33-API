import {
  CallHandler,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  NestInterceptor,
  Param,
  StreamableFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { SkipJwt } from '../../../shared/http/guards/jwt.guard';
import { SensitiveResponse } from '../../../shared/http/sensitive-route';
import { FacilityShareService } from '../application/facility-share-service';
import type { PlanImageKind } from '../domain/facility-plan';
import { FacilityPlanExceptionFilter } from './facility-plan-exception.filter';
import { FacilityShareExceptionFilter } from './facility-share-exception.filter';
import { ApiPublicShare, ApiPublicShareImage } from './facility-share.swagger';

@Injectable()
class FacilityShareHeaders implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const response = context.switchToHttp().getResponse<Response>();
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Robots-Tag', 'noindex');
    return next.handle();
  }
}

@ApiTags('FACILITY')
@Controller('public/facility-share')
@SensitiveResponse()
@UseInterceptors(FacilityShareHeaders)
@UseFilters(FacilityPlanExceptionFilter, FacilityShareExceptionFilter)
export class FacilitySharePublicController {
  constructor(private readonly shares: FacilityShareService) {}

  @Get(':token')
  @SkipJwt()
  @ApiPublicShare()
  async view(@Param('token') token: string) {
    return { data: await this.shares.view(token) };
  }

  @Get(':token/plans/:imageId/file')
  @SkipJwt()
  @ApiPublicShareImage('Xem ảnh sơ đồ mặt bằng được chia sẻ')
  file(@Param('token') token: string, @Param('imageId') imageId: string) {
    return this.image(token, imageId, 'image');
  }

  @Get(':token/plans/:imageId/thumb')
  @SkipJwt()
  @ApiPublicShareImage('Xem ảnh thu nhỏ của sơ đồ mặt bằng được chia sẻ')
  thumb(@Param('token') token: string, @Param('imageId') imageId: string) {
    return this.image(token, imageId, 'thumb');
  }

  private async image(token: string, imageId: string, kind: PlanImageKind) {
    const { stream, mime, size } = await this.shares.open(token, imageId, kind);
    return new StreamableFile(stream, { type: mime, length: size });
  }
}
