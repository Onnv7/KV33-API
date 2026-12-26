import type { Type } from '@nestjs/common';
import { getSchemaPath, type ApiPropertyOptions } from '@nestjs/swagger';
import { facetNames } from '../application/facets';

export function columnFacetSchema(row: Type<unknown>): ApiPropertyOptions {
  return {
    type: 'array',
    items: {
      type: 'object',
      required: ['id', 'label', 'multiple', 'rows'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        label: { type: 'string' },
        multiple: { type: 'boolean' },
        rows: { type: 'array', items: { $ref: getSchemaPath(row) } },
      },
    },
  };
}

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
