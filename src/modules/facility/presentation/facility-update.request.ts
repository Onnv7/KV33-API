import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { SwaggerConstant as LocalSwaggerConstant } from './facility.swagger';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FacilityRecordStatus } from '../../../shared/domain/enums';
import {
  Allow,
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsObject,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import { CommandCenterDto } from './facility.request';
class FacilityUpdateFieldsDto {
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

export class UpdateFacilityDto extends FacilityUpdateFieldsDto {
  @ApiProperty({ example: 'Công ty TNHH ABC' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: FacilityRecordStatus.ACTIVE })
  @IsEnum(FacilityRecordStatus)
  @IsNotEmpty()
  facilityRecordStatus: FacilityRecordStatus;
}

class FacilityChangesDto extends FacilityUpdateFieldsDto {
  @ApiPropertyOptional({ example: 'ABC' })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  name?: string;
}

class FacilityBatchUpdateItemDto {
  @ApiProperty({ example: LocalSwaggerConstant.FACILITY_ID.example })
  @IsString()
  @IsNotEmpty()
  facilityId: string;

  @ApiProperty({ type: () => FacilityChangesDto })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => FacilityChangesDto)
  changes: FacilityChangesDto;
}

export class BatchUpdateFacilityDto {
  @ApiProperty({
    type: [FacilityBatchUpdateItemDto],
    minItems: 1,
    maxItems: 5000,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5000)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FacilityBatchUpdateItemDto)
  items: FacilityBatchUpdateItemDto[];
}

export class DeleteFacilityListDto {
  @ApiProperty({ example: ['6af76fee-3e95-47b4-984f-b1839ee4209c'] })
  @IsArray()
  @IsNotEmpty()
  facilityIdList: string[];
}
