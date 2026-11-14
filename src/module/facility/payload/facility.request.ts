import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityRecordStatus,
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityStatus,
} from '../../../common/constant/enum.constant';
import { FacilityClassification } from '../../../common/constant/enum.constant';
import {
  ArrayMinSize,
  IsArray,
  IsEmpty,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { SwaggerConstant } from '../../../common/constant/swagger.constant';
import { Type } from 'class-transformer';

export class CreateFacilityRequest {
  @ApiProperty({ example: 'Công ty TNHH ABC' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: FacilityStatus.TEMPORARILY_SUSPENDED })
  @IsEnum(FacilityStatus)
  @IsNotEmpty()
  facilityStatus: FacilityStatus;

  @ApiProperty({ example: FacilityRecordStatus.NEW })
  @IsEnum(FacilityRecordStatus)
  @IsNotEmpty()
  facilityRecordStatus: FacilityRecordStatus;

  @ApiProperty({ example: OwnerType.ORGANIZATION })
  @IsEnum(OwnerType)
  @IsNotEmpty()
  ownerType: OwnerType;

  @ApiProperty({ example: '43954PC0326/701CK' })
  @IsString()
  @IsNotEmpty()
  pc07RecordCode: string;

  @ApiProperty({ example: '7925001351371' })
  @IsString()
  @Length(13)
  commandCenterCode: string;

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
    example: [
      FacilityClassification.APPENDIX_2_GROUP_1,
      FacilityClassification.APPENDIX_3,
    ],
  })
  @IsEnum(FacilityClassification, { each: true })
  @IsNotEmpty()
  facilityClassificationList: FacilityClassification[];

  @ApiProperty({ example: false })
  @IsNotEmpty()
  subjectToInsurance: boolean;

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

  @ApiProperty({ example: SwaggerConstant.INDUSTRY_ID.example })
  @IsString()
  @IsNotEmpty()
  industryId: string;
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

  @ApiProperty({ example: FacilityRecordStatus.NEW })
  @IsEnum(FacilityRecordStatus)
  @IsNotEmpty()
  facilityRecordStatus: FacilityRecordStatus;

  @ApiProperty({ example: OwnerType.ORGANIZATION })
  @IsEnum(OwnerType)
  @IsNotEmpty()
  ownerType: OwnerType;

  @ApiProperty({ example: '43954PC0326/701CK' })
  @IsString()
  @IsNotEmpty()
  pc07RecordCode: string;

  @ApiProperty({ example: '7925001351371' })
  @IsString()
  @Length(13)
  commandCenterCode: string;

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
    example: [
      FacilityClassification.APPENDIX_2_GROUP_1,
      FacilityClassification.APPENDIX_3,
    ],
  })
  @IsEnum(FacilityClassification, { each: true })
  @IsNotEmpty()
  facilityClassificationList: FacilityClassification[];

  @ApiProperty({ example: false })
  @IsNotEmpty()
  subjectToInsurance: boolean;

  // scale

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

  @ApiProperty({ example: SwaggerConstant.INDUSTRY_ID.example })
  @IsString()
  @IsNotEmpty()
  industryId: string;
}

// DTO chính nhận mảng từ request body
export class CreateFacilityListRequest {
  @ApiProperty({
    type: [CreateFacilityItemDto],
    description: 'Danh sách các cơ sở cần tạo',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateFacilityItemDto)
  facilities: CreateFacilityItemDto[];

  @ApiProperty({ example: '54d11268-3589-4244-adb2-caa155f6b6cf' })
  @IsString()
  batchId: string;
}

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

  @ApiProperty({ example: OwnerType.ORGANIZATION })
  @IsEnum(OwnerType)
  @IsNotEmpty()
  ownerType: OwnerType;

  @ApiProperty({ example: '43954PC0326/701CK' })
  @IsString()
  @IsNotEmpty()
  pc07RecordCode: string;

  @ApiProperty({ example: '7925001351371' })
  @IsString()
  @Length(13)
  commandCenterCode: string;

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
    example: [
      FacilityClassification.APPENDIX_2_GROUP_1,
      FacilityClassification.APPENDIX_3,
    ],
  })
  @IsEnum(FacilityClassification, { each: true })
  @IsNotEmpty()
  facilityClassificationList: FacilityClassification[];

  @ApiProperty({ example: false })
  @IsNotEmpty()
  subjectToInsurance: boolean;

  // scale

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

  @ApiProperty({ example: SwaggerConstant.INDUSTRY_ID.example })
  @IsString()
  @IsNotEmpty()
  industryId: string;
}

export class DeleteFacilityListDto {
  @ApiProperty({ example: ['6af76fee-3e95-47b4-984f-b1839ee4209c'] })
  @IsArray()
  @IsNotEmpty()
  facilityIdList: string[];
}
