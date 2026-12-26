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
import { facetEnumValues, type FacetFilters } from '../application/facets';

function FacetFilter(values?: string[]) {
  return applyDecorators(
    ApiPropertyOptional({ maxLength: 100, enum: values }),
    ValidateIf((_, value: unknown) => value !== undefined),
    IsString(),
    MaxLength(100),
    ...(values ? [IsIn(values)] : []),
  );
}

export class FacetFilterRequest implements FacetFilters {
  @FacetFilter(facetEnumValues.appendix) appendix?: string;
  @FacetFilter(facetEnumValues.ownerType) ownerType?: string;
  @FacetFilter() field?: string;
  @FacetFilter() industry?: string;
  @FacetFilter() ward?: string;
  @FacetFilter(facetEnumValues.facilityStatus) facilityStatus?: string;
  @FacetFilter() type?: string;
  @FacetFilter() officer?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Lọc theo cột: mã cột, dấu hai chấm, mã lựa chọn',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? [value] : value,
  )
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(/^[\da-f-]{36}:(?:[\da-f-]{36}|true|none)$/, { each: true })
  columns?: string[];
}
