import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import type { CustomValueChanges } from '../../table-column/domain/table-column';

export class SavePenaltyRequest {
  @ApiProperty({ minimum: 1, maximum: 1_000_000, type: 'integer' })
  @Allow()
  shortcomingCount: number;

  @ApiProperty({ minimum: 1, maximum: 1_000_000, type: 'integer' })
  @Allow()
  violationCount: number;

  @ApiProperty({
    minimum: 0.001,
    maximum: 999_999_999,
    multipleOf: 0.001,
    description: 'Triệu đồng',
  })
  @Allow()
  fineMillions: number;
  @ApiPropertyOptional({ maxLength: 2000, description: 'Mô tả lỗi' })
  @Allow()
  violationDescription?: string;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}
