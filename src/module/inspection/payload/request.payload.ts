import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsDate,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import {
  SwaggerConstant,
  SwaggerBody,
} from '../../../common/constant/swagger.constant';
import {
  FacilityStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';
import { Type } from 'class-transformer';

class InspectionScheduleDto {
  @ApiProperty(SwaggerBody.FACILITY_ID)
  @IsNotEmpty()
  @IsString()
  facilityId: string;

  @ApiProperty(SwaggerBody.INSPECTION_DATE)
  @IsNotEmpty()
  @Type(() => Date)
  @IsDate()
  date: Date;
}

export class CreateInspectionScheduleRequest {
  @ApiProperty(SwaggerBody.ACCOUNT_ID)
  @IsNotEmpty()
  @IsString()
  accountId: string;

  @ApiProperty(SwaggerBody.INSPECTION_TYPE)
  @IsNotEmpty()
  @IsEnum(InspectionType)
  type: InspectionType;

  @ApiProperty({
    type: [InspectionScheduleDto],
  })
  @IsNotEmpty()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InspectionScheduleDto)
  inspectionRegisterList: InspectionScheduleDto[];
}

export class CreateInspectionReportRequest {
  @ApiProperty(SwaggerBody.INSPECTION_ID)
  @IsNotEmpty()
  @IsString()
  inspectionId: string;

  @ApiProperty(SwaggerBody.HAS_INSURANCE)
  @IsNotEmpty()
  @IsString()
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

export class CancelInspectionRequest {
  @ApiProperty(SwaggerBody.ID)
  @IsNotEmpty()
  @IsString()
  id: string;

  // @ApiProperty(SwaggerBody.NOTE)
  // @IsString()
  // reason: string;
}
