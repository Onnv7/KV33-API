import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  ArrayMaxSize,
  Min,
} from 'class-validator';
import { FacilityRecordStatus } from '../../domain/enums';

export class PageSizeQuery {
  @Type(() => Number)
  @IsNotEmpty()
  @IsNumber()
  page: number;

  @Type(() => Number)
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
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
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(/^[\da-f-]{36}:(?:[\da-f-]{36}|[A-Z][A-Z0-9_]*|true|false|none)$/, {
    each: true,
  })
  columns?: string[];

  @Transform(asArray)
  @IsArray()
  @IsEnum(FacilityRecordStatus, { each: true })
  @IsOptional()
  status?: FacilityRecordStatus[];

  @Transform(asArray)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  industry?: string[];

  @Transform(asArray)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  ward?: string[];

  @Transform(asArray)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  officer?: string[];
}
