import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseFilters,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { AppController } from '../../../shared/http/app.controller';
import { HasAuthorize } from '../../../shared/http/decorators/role.decorator';
import { FacilityTransferService } from '../application/facility-transfer-service';
import type { TransferActor } from '../domain/facility-transfer';
import { FacilityTransferExceptionFilter } from './facility-transfer-exception.filter';

const actors = [Role.ADMIN, Role.INSPECTION_OFFICER];

@ApiTags('FACILITY')
@Controller('facility/transfers')
@UseFilters(FacilityTransferExceptionFilter)
export class FacilityTransferController extends AppController {
  constructor(private readonly transfers: FacilityTransferService) {
    super();
  }

  @Post()
  @HasAuthorize(actors)
  @ApiOperation({
    summary:
      'Transfer facilities of the open batch to another officer. Admins apply it at once; officers create a request the receiving officer must accept. Pending inspections stay with their officer.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['facilityIds', 'toAccountId'],
      properties: {
        facilityIds: {
          type: 'array',
          items: { type: 'string', format: 'uuid' },
          maxItems: 500,
        },
        toAccountId: { type: 'string', format: 'uuid' },
        note: { type: 'string', maxLength: 500, nullable: true },
      },
    },
  })
  async create(
    @Req() { user }: { user: TransferActor },
    @Body() body: unknown,
  ) {
    return { data: await this.transfers.create(user, body) };
  }

  @Get()
  @HasAuthorize(actors)
  @ApiOperation({
    summary:
      'List pending and the 20 latest decided transfers of the current officer, or of everyone for admins',
  })
  async list(@Req() { user }: { user: TransferActor }) {
    return { data: await this.transfers.list(user) };
  }

  @Get('officers')
  @HasAuthorize(actors)
  @ApiOperation({
    summary: 'List active inspection officers that can receive facilities',
  })
  async officers() {
    return { data: await this.transfers.officers() };
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @HasAuthorize(actors)
  @ApiOperation({
    summary: 'Accept a pending transfer as the receiving officer or an admin',
  })
  async accept(
    @Req() { user }: { user: TransferActor },
    @Param('id') id: string,
  ) {
    return { data: await this.transfers.decide(user, id, 'accept') };
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @HasAuthorize(actors)
  @ApiOperation({
    summary: 'Reject a pending transfer as the receiving officer or an admin',
  })
  async reject(
    @Req() { user }: { user: TransferActor },
    @Param('id') id: string,
  ) {
    return { data: await this.transfers.decide(user, id, 'reject') };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @HasAuthorize(actors)
  @ApiOperation({
    summary: 'Cancel a pending transfer as the sending officer or an admin',
  })
  async cancel(
    @Req() { user }: { user: TransferActor },
    @Param('id') id: string,
  ) {
    return { data: await this.transfers.decide(user, id, 'cancel') };
  }
}
