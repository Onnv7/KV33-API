import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { filterableSourceKeys, type FacetFilters } from '../application/facets';

export function asList({ value }: { value: unknown }) {
  return typeof value === 'string' ? [value] : value;
}

export function MultiValue(description?: string, maxLength = 100) {
  return applyDecorators(
    ApiPropertyOptional({ type: [String], description }),
    Transform(asList),
    ValidateIf((_, value: unknown) => value !== undefined),
    IsArray(),
    ArrayMaxSize(200),
    IsString({ each: true }),
    MaxLength(maxLength, { each: true }),
  );
}

export function MultiChoice(values: readonly string[], description?: string) {
  return applyDecorators(
    ApiPropertyOptional({ type: [String], enum: values, description }),
    Transform(asList),
    ValidateIf((_, value: unknown) => value !== undefined),
    IsArray(),
    ArrayMaxSize(values.length),
    IsIn(values, { each: true }),
  );
}

const noneHint = 'Lặp lại để chọn nhiều; none = chưa có';

export class FacetFilterRequest implements FacetFilters {
  @MultiValue(noneHint) field?: string[];
  @MultiValue(noneHint) industry?: string[];
  @MultiValue(noneHint) ward?: string[];
  @MultiValue(noneHint) type?: string[];
  @MultiValue(noneHint) officer?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Lọc theo cột: mã cột, dấu hai chấm, mã lựa chọn',
  })
  @Transform(asList)
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(/^[\da-f-]{36}:(?:[\da-f-]{36}|[A-Z][A-Z0-9_]*|true|false|none)$/, {
    each: true,
  })
  columns?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: `Lọc theo cột lấy từ cơ sở: ${filterableSourceKeys.join(', ')}, dấu hai chấm, giá trị (none = chưa có)`,
  })
  @Transform(asList)
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(200)
  @Matches(new RegExp(`^(?:${filterableSourceKeys.join('|')}):.{1,255}$`), {
    each: true,
  })
  source?: string[];
}
