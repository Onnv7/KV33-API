import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Allow,
  IsArray,
  ArrayMaxSize,
  ArrayMinSize,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import { UpdateProfileDto } from '../../profile/presentation/profile.request';

export class AccountListQueryDto {
  @ApiProperty({ minimum: 1, example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number;

  @ApiProperty({ minimum: 1, example: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: AccountStatus })
  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}

export class UpdateAccountDto extends UpdateProfileDto {
  @ApiProperty({ example: 'An', maxLength: 50 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(50)
  firstName: string;

  @ApiProperty({ example: 'Nguyễn Văn', maxLength: 50 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(50)
  lastName: string;

  @ApiProperty({ enum: Role, example: Role.INSPECTION_OFFICER })
  @IsEnum(Role)
  role: Role;
}

export class UpdateAccountStatusDto {
  @ApiProperty({ enum: AccountStatus, example: AccountStatus.INACTIVE })
  @IsEnum(AccountStatus)
  status: AccountStatus;
}

export class ImportAccountRowDto {
  @ApiProperty({ minLength: 4, maxLength: 50 })
  username: string;

  @ApiPropertyOptional()
  firstName?: string;

  @ApiPropertyOptional()
  lastName?: string;

  @ApiPropertyOptional({ format: 'email' })
  email?: string;

  @ApiPropertyOptional()
  phoneNumber?: string;

  @ApiPropertyOptional({ format: 'date' })
  birthDate?: string;

  @ApiPropertyOptional({ enum: Role })
  role?: Role;

  @ApiPropertyOptional({ enum: AccountStatus })
  status?: AccountStatus;
}

export class ImportAccountRequestDto {
  @ApiProperty({ type: [ImportAccountRowDto], minItems: 1, maxItems: 500 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @Allow()
  rows: unknown[];
}
