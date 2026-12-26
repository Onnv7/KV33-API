import { ApiPropertyOptional } from '@nestjs/swagger';
import { OwnerType } from '../../../shared/domain/enums';
import { Allow } from 'class-validator';
import { PendingReportRequest } from '../../report/presentation/report.request';

export class PenaltyListRequest extends PendingReportRequest {
  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  to?: string;
  @ApiPropertyOptional({ enum: ['1', '2', 'none'] })
  @Allow()
  group?: '1' | '2' | 'none';

  @ApiPropertyOptional({ enum: [...Object.values(OwnerType), 'none'] })
  @Allow()
  ownerType?: OwnerType | 'none';

  @ApiPropertyOptional()
  @Allow()
  typeId?: string;
}
