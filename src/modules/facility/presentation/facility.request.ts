import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { SwaggerConstant as LocalSwaggerConstant } from './facility.swagger';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FacilityStatus } from '../../../shared/domain/enums';
import {
  Allow,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsObject,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

export class CommandCenterDto {
  @ApiPropertyOptional({ example: '7925006271043' })
  @IsOptional()
  @IsString()
  code?: string | null;
}

export class CreateFacilityRequest {
  @ApiProperty({
    required: false,
    description: 'Cán bộ nhận cơ sở, bắt buộc khi quản trị viên tạo',
  })
  @IsOptional()
  @IsUUID()
  accountId?: string;

  @ApiProperty({ example: 'Công ty TNHH ABC' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: FacilityStatus.TEMPORARILY_SUSPENDED })
  @IsEnum(FacilityStatus)
  @IsNotEmpty()
  facilityStatus: FacilityStatus;

  @ApiPropertyOptional({ example: '43954PC0326/701CK' })
  @IsOptional()
  @IsString()
  pc07RecordCode?: string | null;

  @ApiProperty({
    required: false,
    type: () => CommandCenterDto,
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CommandCenterDto)
  commandCenter?: CommandCenterDto | null;

  @ApiProperty({ example: '54d11268-3589-4244-adb2-caa155f6b6cf' })
  @IsString()
  batchId: string;

  @ApiPropertyOptional({ example: 'Số 123, Đường ABC' })
  @IsOptional()
  @IsString()
  streetName?: string | null;

  @ApiPropertyOptional({ example: 'Thắng Lợi 1' })
  @IsOptional()
  @IsString()
  neighborhood?: string | null;

  @ApiPropertyOptional({ example: 'Dĩ An' })
  @IsOptional()
  @IsString()
  ward?: string | null;

  @ApiPropertyOptional({ example: LocalSwaggerConstant.INDUSTRY_ID.example })
  @IsOptional()
  @IsString()
  industryId?: string | null;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}

class CreateFacilityItemDto {
  @ApiProperty({ example: 'Công ty TNHH ABC' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: FacilityStatus.TEMPORARILY_SUSPENDED })
  @IsEnum(FacilityStatus)
  @IsNotEmpty()
  facilityStatus: FacilityStatus;

  @ApiPropertyOptional({ example: '43954PC0326/701CK' })
  @IsOptional()
  @IsString()
  pc07RecordCode?: string | null;

  @ApiProperty({
    required: false,
    type: () => CommandCenterDto,
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CommandCenterDto)
  commandCenter?: CommandCenterDto | null;

  @ApiPropertyOptional({ example: 'Số 123, Đường ABC' })
  @IsOptional()
  @IsString()
  streetName?: string | null;

  @ApiPropertyOptional({ example: 'Thắng Lợi 1' })
  @IsOptional()
  @IsString()
  neighborhood?: string | null;

  @ApiPropertyOptional({ example: 'Dĩ An' })
  @IsOptional()
  @IsString()
  ward?: string | null;

  @ApiPropertyOptional({ example: LocalSwaggerConstant.INDUSTRY_ID.example })
  @IsOptional()
  @IsString()
  industryId?: string | null;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}

export class CreateFacilityListRequest {
  @ApiProperty({
    required: false,
    description: 'Cán bộ nhận cơ sở, bắt buộc khi quản trị viên tạo',
  })
  @IsOptional()
  @IsUUID()
  accountId?: string;

  @ApiProperty({
    type: [CreateFacilityItemDto],
    description: 'Danh sách các cơ sở cần tạo',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateFacilityItemDto)
  facilityList: CreateFacilityItemDto[];

  @ApiProperty({ example: '54d11268-3589-4244-adb2-caa155f6b6cf' })
  @IsString()
  batchId: string;
}
