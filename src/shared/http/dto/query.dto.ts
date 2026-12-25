import { Transform, Type } from 'class-transformer';
import {
  IsArray,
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
} from '../../domain/enums';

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

export class AccountIdQuery {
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

function asArray({ value }: { value: unknown }): unknown {
  return value === undefined
    ? undefined
    : Array.isArray(value)
      ? value
      : [value];
}
export class FacilityFilterQuery {
  @Transform(asArray)
  @IsArray()
  @IsEnum(FacilityRecordStatus, { each: true })
  @IsOptional()
  status?: FacilityRecordStatus[];

  @Transform(asArray)
  @IsArray()
  @IsEnum(OwnerType, { each: true })
  @IsOptional()
  ownerType?: OwnerType[];

  @Transform(asArray)
  @IsArray()
  @IsEnum(FireSafetyApprovalStatus, { each: true })
  @IsOptional()
  fireSafetyApprovalStatus?: FireSafetyApprovalStatus[];

  @Transform(asArray)
  @IsArray()
  @IsEnum(FacilityAppendix, { each: true })
  @IsOptional()
  facilityAppendixList?: FacilityAppendix[];

  @Transform(asArray)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  industry?: string[];
}
