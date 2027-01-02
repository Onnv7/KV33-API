import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, Matches, ValidateIf } from 'class-validator';

const bothOrNone = (request: OfficerStatsRequest) =>
  request.from !== undefined || request.to !== undefined;

export class OfficerStatsRequest {
  @ApiPropertyOptional({
    format: 'date',
    description:
      'First reported day, inclusive. Requires to. Defaults to today.',
  })
  @ValidateIf(bothOrNone)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    description:
      'Last reported day, inclusive, at most 366 days after from. Requires from.',
  })
  @ValidateIf(bothOrNone)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;
}
