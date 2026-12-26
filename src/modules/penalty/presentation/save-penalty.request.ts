import { ApiProperty } from '@nestjs/swagger';
import { Allow } from 'class-validator';

export class SavePenaltyRequest {
  @ApiProperty({ minimum: 0, maximum: 1_000_000, type: 'integer' })
  @Allow()
  shortcomingCount: number;

  @ApiProperty({ minimum: 0, maximum: 1_000_000, type: 'integer' })
  @Allow()
  violationCount: number;

  @ApiProperty({
    minimum: 0,
    maximum: 999_999_999,
    multipleOf: 0.001,
    description: 'Triệu đồng',
  })
  @Allow()
  fineMillions: number;
}
