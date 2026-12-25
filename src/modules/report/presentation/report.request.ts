import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CoordinatingAgency,
  FacilityStatus,
} from '../../../shared/domain/enums';

export class SaveReportRequest {
  @ApiProperty({ example: '2026-12-25' })
  @IsString()
  inspectedOn: string;

  @ApiProperty({ enum: FacilityStatus })
  @IsEnum(FacilityStatus)
  facilityStatus: FacilityStatus;

  @ApiProperty()
  @IsBoolean()
  insuranceRequired: boolean;

  @ApiProperty()
  @IsBoolean()
  hasInsurance: boolean;

  @ApiPropertyOptional({ enum: CoordinatingAgency, nullable: true })
  @IsOptional()
  @IsEnum(CoordinatingAgency)
  coordinatingAgency?: CoordinatingAgency | null;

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
