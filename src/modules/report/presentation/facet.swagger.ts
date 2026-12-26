import type { Type } from '@nestjs/common';
import { getSchemaPath, type ApiPropertyOptions } from '@nestjs/swagger';
import { facetNames } from '../application/facets';

export function facetSchema(row: Type<unknown>): ApiPropertyOptions {
  return {
    type: 'object',
    required: [...facetNames],
    properties: Object.fromEntries(
      facetNames.map((facet) => [
        facet,
        { type: 'array' as const, items: { $ref: getSchemaPath(row) } },
      ]),
    ),
  };
}
