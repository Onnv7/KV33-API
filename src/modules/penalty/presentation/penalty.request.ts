import { ApiPropertyOptional } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import { FacetedPageRequest } from '../../report/presentation/report.request';

export class PenaltyListRequest extends FacetedPageRequest {
  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  to?: string;
}
