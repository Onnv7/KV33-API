import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

function emptyAsNull({ value }: { value: unknown }) {
  return value === '' ? null : value;
}

function trimmedOrNull({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() || null : value;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({
    type: String,
    format: 'email',
    nullable: true,
    example: 'example@example.com',
  })
  @Transform(emptyAsNull)
  @IsOptional()
  @IsEmail()
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '0123456789' })
  @Transform(emptyAsNull)
  @IsOptional()
  @Matches(/^(0|\+84)\d{9,10}$/)
  phoneNumber?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 50,
    example: 'Đại úy',
  })
  @Transform(trimmedOrNull)
  @ValidateIf((_, value) => value !== undefined)
  @IsString({ message: 'Cấp bậc là bắt buộc' })
  @IsNotEmpty({ message: 'Cấp bậc là bắt buộc' })
  @MaxLength(50)
  rank?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    example: '2002-12-06',
  })
  @Transform(emptyAsNull)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  birthDate?: string | null;
}
