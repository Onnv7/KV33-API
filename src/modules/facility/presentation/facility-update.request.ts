import type { CustomValueChanges } from '../../table-column/domain/table-column';
import { SwaggerConstant as LocalSwaggerConstant } from './facility.swagger';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  FacilityStatus,
} from '../../../shared/domain/enums';
import {
  Allow,
  IsArray,
  IsDefined,
  IsEnum,
  IsNotEmpty,
  IsString,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import { CommandCenterDto } from './facility.request';
export class UpdateFacilityDto {
  @ApiProperty({ example: 'Công ty TNHH ABC' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: FacilityStatus.TEMPORARILY_SUSPENDED })
  @IsEnum(FacilityStatus)
  @IsNotEmpty()
  facilityStatus: FacilityStatus;

  @ApiProperty({ example: FacilityRecordStatus.ACTIVE })
  @IsEnum(FacilityRecordStatus)
  @IsNotEmpty()
  facilityRecordStatus: FacilityRecordStatus;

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

  @ApiProperty({ example: LocalSwaggerConstant.INDUSTRY_ID.example })
  @IsString()
  @IsNotEmpty()
  industryId: string;

  @ApiPropertyOptional({ type: Object })
  @Allow()
  customValues?: CustomValueChanges;
}

export class DeleteFacilityListDto {
  @ApiProperty({ example: ['6af76fee-3e95-47b4-984f-b1839ee4209c'] })
  @IsArray()
  @IsNotEmpty()
  facilityIdList: string[];
}
