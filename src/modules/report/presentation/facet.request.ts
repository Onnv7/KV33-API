import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsString, MaxLength, ValidateIf } from 'class-validator';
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
}
