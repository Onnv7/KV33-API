import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { SwaggerConstant as LocalSwaggerConstant } from './facility.swagger';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityStatus,
} from '../../../shared/domain/enums';
import { FacilityAppendix } from '../../../shared/domain/enums';
import {
  Allow,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

export class CommandCenterDto {
  @ApiProperty({ example: '7925006271043' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isDbDeclared: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  isTransmissionCommitted: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  hasInstalledTransmission: boolean;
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

  @ApiProperty({ example: OwnerType.ORGANIZATION })
  @IsEnum(OwnerType)
  @IsNotEmpty()
  ownerType: OwnerType;

  @ApiProperty({ example: '43954PC0326/701CK' })
  @IsString()
  @IsNotEmpty()
  pc07RecordCode: string;

  @ApiProperty({
    required: true,
    type: () => CommandCenterDto,
  })
  @IsDefined()
  @ValidateNested()
  @Type(() => CommandCenterDto)
  commandCenter: CommandCenterDto;

  @ApiProperty({ example: '54d11268-3589-4244-adb2-caa155f6b6cf' })
  @IsString()
  batchId: string;

  @ApiProperty({ example: 'Số 123, Đường ABC' })
  @IsString()
  @IsNotEmpty()
  streetName: string;

  @ApiProperty({ example: 'Thắng Lợi 1' })
  @IsString()
  @IsNotEmpty()
  neighborhood: string;

  @ApiProperty({ example: 'Dĩ An' })
  @IsString()
  @IsNotEmpty()
  ward: string;

  @ApiProperty({ example: 2020 })
  @IsNumber()
  establishedYear: number;

  @ApiProperty({ example: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED })
  @IsEnum(FireSafetyApprovalStatus)
  @IsOptional()
  fireSafetyApprovalStatus: FireSafetyApprovalStatus;

  @ApiProperty({
    example: [FacilityAppendix.APPENDIX_2_GROUP_1, FacilityAppendix.APPENDIX_3],
  })
  @IsEnum(FacilityAppendix, { each: true })
  @IsNotEmpty()
  facilityAppendixList: FacilityAppendix[];

  @ApiProperty({ example: 3 })
  @IsNumber()
  @IsNotEmpty()
  numberOfFloors: number;

  @ApiProperty({ example: 120.5 })
  @IsNumber()
  @IsNotEmpty()
  totalArea: number;

  @ApiProperty({ example: 300.0 })
  @IsNumber()
  @IsNotEmpty()
  volume: number;

  @ApiProperty({ example: LocalSwaggerConstant.INDUSTRY_ID.example })
  @IsString()
  @IsNotEmpty()
  industryId: string;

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

  @ApiProperty({ example: OwnerType.ORGANIZATION })
  @IsEnum(OwnerType)
  @IsNotEmpty()
  ownerType: OwnerType;

  @ApiProperty({ example: '43954PC0326/701CK' })
  @IsString()
  @IsNotEmpty()
  pc07RecordCode: string;

  @ApiProperty({
    required: false,
    type: () => CommandCenterDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => CommandCenterDto)
  commandCenter: CommandCenterDto;

  @ApiProperty({ example: 'Số 123, Đường ABC' })
  @IsString()
  @IsNotEmpty()
  streetName: string;

  @ApiProperty({ example: 'Thắng Lợi 1' })
  @IsString()
  @IsNotEmpty()
  neighborhood: string;

  @ApiProperty({ example: 'Dĩ An' })
  @IsString()
  @IsNotEmpty()
  ward: string;

  @ApiProperty({ example: 2020 })
  @IsNumber()
  establishedYear: number;

  @ApiProperty({ example: FireSafetyApprovalStatus.APPROVED_AND_ACCEPTED })
  @IsEnum(FireSafetyApprovalStatus)
  @IsOptional()
  fireSafetyApprovalStatus: FireSafetyApprovalStatus;

  @ApiProperty({
    example: [FacilityAppendix.APPENDIX_2_GROUP_1, FacilityAppendix.APPENDIX_3],
  })
  @IsEnum(FacilityAppendix, { each: true })
  @IsNotEmpty()
  facilityAppendixList: FacilityAppendix[];

  @ApiProperty({ example: 3 })
  @IsNumber()
  @IsNotEmpty()
  numberOfFloors: number;

  @ApiProperty({ example: 120.5 })
  @IsNumber()
  @IsNotEmpty()
  totalArea: number;

  @ApiProperty({ example: 300.0 })
  @IsNumber()
  @IsNotEmpty()
  volume: number;

  @ApiProperty({ example: LocalSwaggerConstant.INDUSTRY_ID.example })
  @IsString()
  @IsNotEmpty()
  industryId: string;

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
