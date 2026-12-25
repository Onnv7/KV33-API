import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { SwaggerBody } from '../../../common/constant/swagger.constant';
import {
  FacilityStatus,
  InspectionStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';
import { Transform, Type } from 'class-transformer';

export class InspectionListRequest {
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
  @IsEnum(InspectionType)
  type: InspectionType;
  @ApiPropertyOptional({ maxLength: MAX_NOTE_LENGTH })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(MAX_NOTE_LENGTH)
  note?: string;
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
}

export class CreateInspectionScheduleRequest {
  @ApiPropertyOptional(SwaggerBody.ACCOUNT_ID)
  @IsOptional()
  @IsString()
  accountId?: string;

  @ApiProperty(SwaggerBody.INSPECTION_TYPE)
  @IsNotEmpty()
  @IsEnum(InspectionType)
  type: InspectionType;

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

export class CreateInspectionReportRequest {
  @ApiProperty(SwaggerBody.INSPECTION_ID)
  @IsNotEmpty()
  @IsString()
  inspectionId: string;

  @ApiPropertyOptional({
    type: String,
    example: '2026-12-24',
    description: 'Day of the visit. Defaults to the scheduled day.',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  inspectedOn?: string;

  @ApiProperty(SwaggerBody.HAS_INSURANCE)
  @IsNotEmpty()
  @IsBoolean()
  hasInsurance: boolean;

  @ApiProperty(SwaggerBody.FACILITY_STATUS)
  @IsNotEmpty()
  @IsEnum(FacilityStatus)
  facilityStatus: FacilityStatus;

  @ApiProperty(SwaggerBody.GUIDELINE_COUNT)
  @IsNotEmpty()
  @IsNumber()
  guidelineCount: number;

  @ApiProperty(SwaggerBody.ACCOUNT_ID)
  @IsNotEmpty()
  @IsString()
  accountId: string;

  @ApiProperty(SwaggerBody.NOTE)
  @IsOptional()
  @IsString()
  note?: string;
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
  @IsEnum(InspectionType)
  type?: InspectionType;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(MAX_NOTE_LENGTH)
  note?: string;
}

export class InspectionStatisticsRequest {
  @ApiProperty() @IsString() from: string;
  @ApiProperty() @IsString() to: string;

  @ApiPropertyOptional() @IsOptional() @IsString() accountId?: string;
}
