import { SwaggerBody } from './inspection.swagger';
import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
  PickType,
} from '@nestjs/swagger';
import { FacetFilterRequest } from '../../report/presentation/facet.request';
import { ScheduleSortRequest } from './schedule-sort.request';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import {
  Allow,
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { InspectionStatus } from '../../../shared/domain/enums';
import { Transform, Type } from 'class-transformer';

export class InspectionListRequest extends IntersectionType(
  PickType(FacetFilterRequest, [
    'ward',
    'type',
    'officer',
    'columns',
    'source',
  ] as const),
  ScheduleSortRequest,
) {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  key?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? [value] : value,
  )
  @IsArray()
  @IsEnum(InspectionStatus, { each: true })
  statusList?: InspectionStatus[];
}

export class InspectionAccountListRequest extends InspectionListRequest {
  @IsOptional()
  @IsString()
  accountId?: string;
}

const MAX_NOTE_LENGTH = 1000;
class ImportEntryDto {
  @ApiProperty(SwaggerBody.FACILITY_ID)
  @IsString()
  @IsNotEmpty()
  facilityId: string;
  @ApiProperty({ example: '2026-12-24' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;
  @ApiProperty(SwaggerBody.INSPECTION_TYPE)
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  typeId: string;
  @ApiPropertyOptional({ maxLength: MAX_NOTE_LENGTH })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(MAX_NOTE_LENGTH)
  note?: string;
  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  accountId?: string;
  @ApiPropertyOptional({ type: Object })
  @Allow()
  scheduleValues?: CustomValueChanges;
}

export class ImportSchedulesRequest {
  @ApiProperty() @IsBoolean() dryRun: boolean;
  @ApiProperty({ type: [ImportEntryDto], minItems: 1, maxItems: 500 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ImportEntryDto)
  entries: ImportEntryDto[];
}

class InspectionScheduleDto {
  @ApiProperty(SwaggerBody.FACILITY_ID)
  @IsNotEmpty()
  @IsString()
  facilityId: string;

  @ApiProperty({ type: String, example: '2026-12-24' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}(?:T.*)?$/)
  @IsDateString({ strictSeparator: true })
  date: string;

  @ApiPropertyOptional({ maxLength: MAX_NOTE_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_NOTE_LENGTH)
  note?: string;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  scheduleValues?: CustomValueChanges;
}

export class CreateInspectionScheduleRequest {
  @ApiPropertyOptional(SwaggerBody.ACCOUNT_ID)
  @IsOptional()
  @IsString()
  accountId?: string;

  @ApiProperty(SwaggerBody.INSPECTION_TYPE)
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  typeId: string;

  @ApiProperty({
    type: [InspectionScheduleDto],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => InspectionScheduleDto)
  inspectionRegisterList: InspectionScheduleDto[];
}

export class UpdateInspectionScheduleRequest {
  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  accountId?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  facilityId?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  date?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(36)
  typeId?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(MAX_NOTE_LENGTH)
  note?: string;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  scheduleValues?: CustomValueChanges;
}

export class InspectionStatisticsRequest {
  @ApiProperty() @IsString() from: string;
  @ApiProperty() @IsString() to: string;

  @ApiPropertyOptional() @IsOptional() @IsString() accountId?: string;
}
