import { ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateIf } from 'class-validator';
import { IsDateString, IsOptional, Matches } from 'class-validator';

export class OfficerStatsRequest {
  @ApiPropertyOptional({
    format: 'date',
    description: 'Day to count for. Defaults to today.',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  day?: string;

  @ApiPropertyOptional({
    format: 'date',
    description: 'First day of the custom range, inclusive. Requires to.',
  })
  @ValidateIf(
    (request: OfficerStatsRequest) =>
      request.to !== undefined || request.from !== undefined,
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;

  @ApiPropertyOptional({
    format: 'date',
    description:
      'Last day of the custom range, inclusive, at most 366 days after from. Requires from.',
  })
  @ValidateIf(
    (request: OfficerStatsRequest) =>
      request.to !== undefined || request.from !== undefined,
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;
}
