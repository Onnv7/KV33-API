import type { CustomValueChanges } from '../../table-column/domain/table-column';
import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  Allow,
  ArrayMaxSize,
  IsArray,
  IsUUID,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { SavePenaltyRequest } from '../../penalty/presentation/save-penalty.request';
import { FacilityStatus } from '../../../shared/domain/enums';
import { FacetFilterRequest } from './facet.request';

class OfficerFilterRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  officerId?: string;
}

export class PendingReportRequest extends OfficerFilterRequest {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Allow()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN,
  )
  page = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @Allow()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN,
  )
  pageSize = 10;

  @ApiPropertyOptional({ maxLength: 200 })
  @Allow()
  keyword?: string;
}

export class FacetedPageRequest extends IntersectionType(
  PendingReportRequest,
  FacetFilterRequest,
) {}

export class ReportListRequest extends FacetedPageRequest {
  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @Allow()
  to?: string;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  onlyLate?: boolean;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  withoutPenalty?: boolean;
}

export class ReportSummaryRequest extends IntersectionType(
  OfficerFilterRequest,
  FacetFilterRequest,
) {
  @ApiProperty({ format: 'date' })
  @Allow()
  from: string;

  @ApiProperty({ format: 'date' })
  @Allow()
  to: string;
}

export class SaveReportRequest {
  @ApiProperty({ enum: FacilityStatus })
  @IsEnum(FacilityStatus)
  facilityStatus: FacilityStatus;

  @ApiProperty()
  @IsBoolean()
  insuranceRequired: boolean;

  @ApiProperty()
  @IsBoolean()
  hasInsurance: boolean;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  coordinatingAgencyIds: string[];

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  guidelineCount: number;

  @ApiPropertyOptional({ maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string | null;

  @ApiPropertyOptional({ type: SavePenaltyRequest })
  @Allow()
  penalty?: SavePenaltyRequest;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}

export class SetWindowRequest {
  @ApiProperty({ example: '05:00' })
  @IsString()
  openTime: string;

  @ApiProperty({ example: '18:30' })
  @IsString()
  lockTime: string;
}

export class SetManualWindowRequest {
  @ApiProperty()
  @IsBoolean()
  isOpen: boolean;
}
