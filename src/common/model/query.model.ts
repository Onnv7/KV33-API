import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsEmail,
  IsEmpty,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import {
  FacilityAppendix,
  FacilityRecordStatus,
  FireSafetyApprovalStatus,
  InspectionScheduleStatus,
  OwnerType,
} from '../constant/enum.constant';
import { AppendixEntity } from '../../entity/appendix.entity';
@ValidatorConstraint({ name: 'dateRangePair', async: false })
class DateRangePairConstraint implements ValidatorConstraintInterface {
  validate(_: unknown, args: ValidationArguments) {
    const query = args.object as DateRangeQuery;
    return Boolean(query.from) === Boolean(query.to);
  }

  defaultMessage() {
    return 'Both from and to must be provided together';
  }
}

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

export class InspectionStatusQuery {
  @IsArray()
  @IsEnum(InspectionScheduleStatus, { each: true })
  @IsOptional()
  statusList: InspectionScheduleStatus[];
}

export class DateRangeQuery {
  @Type(() => String)
  @Type(() => Date)
  @IsOptional()
  from: string;

  @Type(() => String)
  @Type(() => Date)
  @IsOptional()
  @Validate(DateRangePairConstraint)
  to: string;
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
