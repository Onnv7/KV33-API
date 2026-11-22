import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEmpty,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import {
  FacilityAppendix,
  FacilityRecordStatus,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../constant/enum.constant';
import { AppendixEntity } from '../../entity/appendix.entity';

export class PageSizeQuery {
  @Type(() => Number)
  @IsNotEmpty()
  @IsNumber()
  page: number;

  @Type(() => Number)
  @IsNotEmpty()
  @IsNumber()
  pageSize: number;
}

export class BatchIdQuery {
  @Type(() => String)
  @IsString()
  @IsNotEmpty()
  batchId: string;
}

export class AccountIdOptionalQuery {
  @Type(() => String)
  @IsString()
  @IsOptional()
  accountId: string;
}

export class KeyQuery {
  @Type(() => String)
  @IsString()
  @IsOptional()
  key: string;
}

export class FacilityFilterQuery {
  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  @IsArray()
  @IsEnum(FacilityRecordStatus, { each: true })
  @IsOptional()
  status?: FacilityRecordStatus[];

  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  @IsArray()
  @IsEnum(OwnerType, { each: true })
  @IsOptional()
  ownerType?: OwnerType[];

  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  @IsArray()
  @IsEnum(FireSafetyApprovalStatus, { each: true })
  @IsOptional()
  fireSafetyApprovalStatus?: FireSafetyApprovalStatus[];

  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  @IsArray()
  @IsEnum(FacilityAppendix, { each: true })
  @IsOptional()
  facilityAppendixList?: FacilityAppendix[];

  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  industry?: string[];
}
