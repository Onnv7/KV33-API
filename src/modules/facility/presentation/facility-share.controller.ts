import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import { Role } from '../../../shared/domain/enums';
import { AppController } from '../../../shared/http/app.controller';
import { HasAuthorize } from '../../../shared/http/decorators/role.decorator';
import { SensitiveResponse } from '../../../shared/http/sensitive-route';
import type { FacilityUser } from '../application/facility-access';
import { FacilityShareService } from '../application/facility-share-service';
import { FacilityShareError } from '../domain/facility-share';
import { FacilityExceptionFilter } from './facility-exception.filter';
import { FacilityShareExceptionFilter } from './facility-share-exception.filter';
import {
  ApiCreateShare,
  ApiListShares,
  ApiRevokeShare,
} from './facility-share.swagger';

function shareId(id: string) {
  if (!isUUID(id)) throw new FacilityShareError('invalid');
  return id;
}

function shareBatch(batchId: unknown) {
  if (typeof batchId !== 'string' || !batchId.trim()) {
    throw new FacilityShareError('invalid');
  }
  return batchId;
}

@ApiTags('FACILITY')
@Controller('facility')
@SensitiveResponse()
@UseFilters(FacilityExceptionFilter, FacilityShareExceptionFilter)
export class FacilityShareController extends AppController {
  constructor(private readonly shares: FacilityShareService) {
    super();
  }

  @Post(':facilityId/shares')
  @HasAuthorize(Object.values(Role))
  @ApiCreateShare()
  async create(
    @Req() { user }: { user: FacilityUser },
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @Body('durationMinutes') durationMinutes: unknown,
  ) {
    return {
      data: await this.shares.create(
        user,
        shareId(facilityId),
        shareBatch(batchId),
        durationMinutes,
      ),
    };
  }

  @Get(':facilityId/shares')
  @HasAuthorize(Object.values(Role))
  @ApiListShares()
  async list(
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
  ) {
    return {
      data: await this.shares.list(shareId(facilityId), shareBatch(batchId)),
    };
  }

  @Delete('shares/:id')
  @HasAuthorize(Object.values(Role))
  @ApiRevokeShare()
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @Req() { user }: { user: FacilityUser },
    @Param('id') id: string,
  ) {
    await this.shares.revoke(user, shareId(id));
  }
}
