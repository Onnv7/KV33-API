import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  fieldKeys,
  maxInspections,
  templateKinds,
  type FieldValues,
  type TemplateBlock,
  type TemplateKind,
} from '../domain/inspection-docs';

export const wordMime =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const zipMime = 'application/zip';

const values = {
  type: 'object' as const,
  properties: Object.fromEntries(
    fieldKeys.map((key) => [key, { type: 'string' as const, maxLength: 500 }]),
  ),
  additionalProperties: false,
};

class OfficerResponse {
  @ApiProperty() id: string;
  @ApiProperty({ type: String, nullable: true }) rank: string | null;
  @ApiProperty() name: string;
  @ApiProperty() givenName: string;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
}

export class DefaultsResponse {
  @ApiProperty(values) values: FieldValues;
  @ApiProperty({ type: OfficerResponse }) officer: OfficerResponse;
}

class FacilityRowRequest {
  @ApiProperty() name: string;
  @ApiProperty() address: string;
  @ApiProperty() time: string;
  @ApiProperty() note: string;
}

export class GenerateRequest {
  @ApiProperty({ required: false }) officerId?: string;
  @ApiProperty({ type: [String], minItems: 1, maxItems: maxInspections })
  inspectionIds: string[];
  @ApiProperty(values) values: FieldValues;
  @ApiProperty({ type: [FacilityRowRequest] }) rows: FacilityRowRequest[];
  @ApiPropertyOptional({ default: false }) red?: boolean;
}

export class TemplateResponse {
  @ApiProperty({ enum: templateKinds }) kind: TemplateKind;
  @ApiProperty() fileName: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  uploadedAt: Date | null;
  @ApiProperty() isDefault: boolean;
}

const nullableText = { type: 'string' as const, nullable: true };

const templateBlock = {
  oneOf: [
    {
      type: 'object' as const,
      required: ['kind', 'path', 'text', 'locked'],
      properties: {
        kind: { type: 'string' as const, enum: ['paragraph'] },
        path: {
          type: 'object' as const,
          properties: {
            kind: { type: 'string' as const, enum: ['paragraph'] },
            body: { type: 'integer' as const },
          },
        },
        text: { type: 'string' as const },
        locked: nullableText,
      },
    },
    {
      type: 'object' as const,
      required: ['kind', 'body', 'rows'],
      properties: {
        kind: { type: 'string' as const, enum: ['table'] },
        body: { type: 'integer' as const },
        rows: {
          type: 'array' as const,
          items: {
            type: 'object' as const,
            properties: {
              row: { type: 'integer' as const },
              texts: {
                type: 'array' as const,
                items: { type: 'string' as const },
              },
              locked: { type: 'array' as const, items: nullableText },
            },
          },
        },
      },
    },
  ],
};

export class TemplateOutlineResponse extends TemplateResponse {
  @ApiProperty() hasPrevious: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  previousUploadedAt: Date | null;
  @ApiProperty({ type: 'array', items: templateBlock })
  blocks: TemplateBlock[];
}

export function ApiTemplateKind() {
  return ApiParam({ name: 'kind', enum: templateKinds });
}

export function ApiBinaryFile(summary: string, mime: string, roles?: Role[]) {
  return applyDecorators(
    ApiConfigApp(
      roles
        ? { summary, roles, status: HttpStatus.OK }
        : { summary, allowedAllRoles: true, status: HttpStatus.OK },
    ),
    ApiOkResponse({
      content: { [mime]: { schema: { type: 'string', format: 'binary' } } },
    }),
  );
}

export const adminRoles = [Role.ADMIN];
