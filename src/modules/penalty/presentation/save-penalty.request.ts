import { ApiPropertyOptional } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import type { CustomValueChanges } from '../../table-column/domain/table-column';

export class SavePenaltyRequest {
  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}
